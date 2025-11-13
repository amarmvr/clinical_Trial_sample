from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
from passlib.context import CryptContext
import jwt
from fastapi.responses import StreamingResponse
import io
import csv

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
SECRET_KEY = os.environ.get('SECRET_KEY', 'your-secret-key-change-in-production')
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7  # 7 days

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# Security
security = HTTPBearer()

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")


# ==================== Models ====================

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    role: str = "staff"  # staff, admin

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: EmailStr
    full_name: str
    role: str = "staff"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Token(BaseModel):
    access_token: str
    token_type: str
    user: User

class PatientCreate(BaseModel):
    patient_name: str
    patient_id: str  # Hospital patient ID
    age: int
    gender: str
    condition: Optional[str] = None
    admission_date: datetime

class Patient(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    patient_name: str
    patient_id: str
    age: int
    gender: str
    condition: Optional[str] = None
    admission_date: datetime
    created_by: str  # User ID
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class VitalReadingCreate(BaseModel):
    patient_id: str
    time_of_reading: datetime
    trial_device_reading: Optional[float] = None  # NV Core
    probe_reading: Optional[float] = None  # esophageal/nasal/rectal
    room_temperature: Optional[float] = None  # NEW FIELD
    body_temperature: Optional[float] = None  # NEW FIELD
    heart_rate: Optional[int] = None
    spo2: Optional[float] = None
    blood_pressure: Optional[str] = None  # e.g., "120/80"
    medications_given: Optional[str] = None

class VitalReading(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    patient_id: str
    time_of_reading: datetime
    trial_device_reading: Optional[float] = None
    probe_reading: Optional[float] = None
    room_temperature: Optional[float] = None
    body_temperature: Optional[float] = None
    heart_rate: Optional[int] = None
    spo2: Optional[float] = None
    blood_pressure: Optional[str] = None
    medications_given: Optional[str] = None
    recorded_by: str  # User ID
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


# ==================== Helper Functions ====================

def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password):
    return pwd_context.hash(password)

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    token = credentials.credentials
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid authentication credentials"
            )
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token has expired"
        )
    except jwt.JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials"
        )
    
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found"
        )
    
    # Convert ISO string timestamp back to datetime if needed
    if isinstance(user.get('created_at'), str):
        user['created_at'] = datetime.fromisoformat(user['created_at'])
    
    return User(**user)


# ==================== Authentication Routes ====================

@api_router.post("/auth/signup", response_model=Token)
async def signup(user_data: UserCreate):
    # Check if user already exists
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered"
        )
    
    # Create new user
    hashed_password = get_password_hash(user_data.password)
    user = User(
        email=user_data.email,
        full_name=user_data.full_name,
        role=user_data.role
    )
    
    user_dict = user.model_dump()
    user_dict['created_at'] = user_dict['created_at'].isoformat()
    user_dict['hashed_password'] = hashed_password
    
    await db.users.insert_one(user_dict)
    
    # Create access token
    access_token = create_access_token(data={"sub": user.id})
    
    return Token(access_token=access_token, token_type="bearer", user=user)

@api_router.post("/auth/login", response_model=Token)
async def login(user_data: UserLogin):
    user = await db.users.find_one({"email": user_data.email}, {"_id": 0})
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password"
        )
    
    if not verify_password(user_data.password, user['hashed_password']):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password"
        )
    
    # Convert ISO string timestamp back to datetime
    if isinstance(user.get('created_at'), str):
        user['created_at'] = datetime.fromisoformat(user['created_at'])
    
    # Remove hashed_password from response
    user.pop('hashed_password', None)
    user_obj = User(**user)
    
    # Create access token
    access_token = create_access_token(data={"sub": user_obj.id})
    
    return Token(access_token=access_token, token_type="bearer", user=user_obj)

@api_router.get("/auth/me", response_model=User)
async def get_me(current_user: User = Depends(get_current_user)):
    return current_user


# ==================== Patient Routes ====================

@api_router.post("/patients", response_model=Patient)
async def create_patient(patient_data: PatientCreate, current_user: User = Depends(get_current_user)):
    # Check if patient_id already exists
    existing_patient = await db.patients.find_one({"patient_id": patient_data.patient_id})
    if existing_patient:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Patient ID already exists"
        )
    
    patient = Patient(
        **patient_data.model_dump(),
        created_by=current_user.id
    )
    
    patient_dict = patient.model_dump()
    patient_dict['admission_date'] = patient_dict['admission_date'].isoformat()
    patient_dict['created_at'] = patient_dict['created_at'].isoformat()
    
    await db.patients.insert_one(patient_dict)
    
    return patient

@api_router.get("/patients", response_model=List[Patient])
async def get_patients(current_user: User = Depends(get_current_user)):
    patients = await db.patients.find({}, {"_id": 0}).to_list(1000)
    
    for patient in patients:
        if isinstance(patient.get('admission_date'), str):
            patient['admission_date'] = datetime.fromisoformat(patient['admission_date'])
        if isinstance(patient.get('created_at'), str):
            patient['created_at'] = datetime.fromisoformat(patient['created_at'])
    
    return patients

@api_router.get("/patients/{patient_id}", response_model=Patient)
async def get_patient(patient_id: str, current_user: User = Depends(get_current_user)):
    patient = await db.patients.find_one({"id": patient_id}, {"_id": 0})
    if not patient:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Patient not found"
        )
    
    if isinstance(patient.get('admission_date'), str):
        patient['admission_date'] = datetime.fromisoformat(patient['admission_date'])
    if isinstance(patient.get('created_at'), str):
        patient['created_at'] = datetime.fromisoformat(patient['created_at'])
    
    return Patient(**patient)


# ==================== Vital Readings Routes ====================

@api_router.post("/vitals", response_model=VitalReading)
async def create_vital_reading(vital_data: VitalReadingCreate, current_user: User = Depends(get_current_user)):
    # Verify patient exists
    patient = await db.patients.find_one({"id": vital_data.patient_id})
    if not patient:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Patient not found"
        )
    
    vital = VitalReading(
        **vital_data.model_dump(),
        recorded_by=current_user.id
    )
    
    vital_dict = vital.model_dump()
    vital_dict['time_of_reading'] = vital_dict['time_of_reading'].isoformat()
    vital_dict['created_at'] = vital_dict['created_at'].isoformat()
    
    await db.vital_readings.insert_one(vital_dict)
    
    return vital

@api_router.get("/vitals/patient/{patient_id}", response_model=List[VitalReading])
async def get_patient_vitals(patient_id: str, current_user: User = Depends(get_current_user)):
    vitals = await db.vital_readings.find({"patient_id": patient_id}, {"_id": 0}).to_list(1000)
    
    for vital in vitals:
        if isinstance(vital.get('time_of_reading'), str):
            vital['time_of_reading'] = datetime.fromisoformat(vital['time_of_reading'])
        if isinstance(vital.get('created_at'), str):
            vital['created_at'] = datetime.fromisoformat(vital['created_at'])
    
    # Sort by time_of_reading descending (most recent first)
    vitals.sort(key=lambda x: x['time_of_reading'], reverse=True)
    
    return vitals

@api_router.get("/vitals/{vital_id}", response_model=VitalReading)
async def get_vital_reading(vital_id: str, current_user: User = Depends(get_current_user)):
    vital = await db.vital_readings.find_one({"id": vital_id}, {"_id": 0})
    if not vital:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Vital reading not found"
        )
    
    if isinstance(vital.get('time_of_reading'), str):
        vital['time_of_reading'] = datetime.fromisoformat(vital['time_of_reading'])
    if isinstance(vital.get('created_at'), str):
        vital['created_at'] = datetime.fromisoformat(vital['created_at'])
    
    return VitalReading(**vital)

@api_router.put("/vitals/{vital_id}", response_model=VitalReading)
async def update_vital_reading(vital_id: str, vital_data: VitalReadingCreate, current_user: User = Depends(get_current_user)):
    existing_vital = await db.vital_readings.find_one({"id": vital_id})
    if not existing_vital:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Vital reading not found"
        )
    
    update_dict = vital_data.model_dump()
    update_dict['time_of_reading'] = update_dict['time_of_reading'].isoformat()
    
    await db.vital_readings.update_one(
        {"id": vital_id},
        {"$set": update_dict}
    )
    
    updated_vital = await db.vital_readings.find_one({"id": vital_id}, {"_id": 0})
    
    if isinstance(updated_vital.get('time_of_reading'), str):
        updated_vital['time_of_reading'] = datetime.fromisoformat(updated_vital['time_of_reading'])
    if isinstance(updated_vital.get('created_at'), str):
        updated_vital['created_at'] = datetime.fromisoformat(updated_vital['created_at'])
    
    return VitalReading(**updated_vital)

@api_router.delete("/vitals/{vital_id}")
async def delete_vital_reading(vital_id: str, current_user: User = Depends(get_current_user)):
    result = await db.vital_readings.delete_one({"id": vital_id})
    if result.deleted_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Vital reading not found"
        )
    
    return {"message": "Vital reading deleted successfully"}


# ==================== Export Routes ====================

@api_router.get("/export/patient/{patient_id}")
async def export_patient_vitals(patient_id: str, current_user: User = Depends(get_current_user)):
    # Get patient info
    patient = await db.patients.find_one({"id": patient_id}, {"_id": 0})
    if not patient:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Patient not found"
        )
    
    # Get all vitals for this patient
    vitals = await db.vital_readings.find({"patient_id": patient_id}, {"_id": 0}).to_list(1000)
    
    # Sort by time_of_reading
    vitals.sort(key=lambda x: x['time_of_reading'])
    
    # Create CSV
    output = io.StringIO()
    writer = csv.writer(output)
    
    # Write header
    writer.writerow([
        "S/N",
        "Time of Reading",
        "Trial Device (NV Core) Reading (°C)",
        "Probe Reading (esophageal/nasal/rectal) (°C)",
        "Room Temperature (°C)",
        "Body Temperature (°C)",
        "Heart Rate (bpm)",
        "SpO2 (%)",
        "BP (mm Hg)",
        "Medications Given"
    ])
    
    # Write patient info
    writer.writerow([])
    writer.writerow(["Patient Name:", patient.get('patient_name', '')])
    writer.writerow(["Patient ID:", patient.get('patient_id', '')])
    writer.writerow(["Age:", patient.get('age', '')])
    writer.writerow(["Gender:", patient.get('gender', '')])
    writer.writerow(["Condition:", patient.get('condition', '')])
    writer.writerow([])
    
    # Write vitals data
    for idx, vital in enumerate(vitals, 1):
        time_reading = vital.get('time_of_reading')
        if isinstance(time_reading, str):
            time_reading = datetime.fromisoformat(time_reading)
        
        writer.writerow([
            idx,
            time_reading.strftime("%Y-%m-%d %H:%M:%S") if time_reading else "",
            vital.get('trial_device_reading', ''),
            vital.get('probe_reading', ''),
            vital.get('room_temperature', ''),
            vital.get('body_temperature', ''),
            vital.get('heart_rate', ''),
            vital.get('spo2', ''),
            vital.get('blood_pressure', ''),
            vital.get('medications_given', '')
        ])
    
    output.seek(0)
    
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={
            "Content-Disposition": f"attachment; filename=patient_{patient.get('patient_id', 'unknown')}_vitals.csv"
        }
    )


# ==================== Basic Routes ====================

@api_router.get("/")
async def root():
    return {"message": "Clinical Trial App API for MAMC - Yantram Medtech"}


# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
