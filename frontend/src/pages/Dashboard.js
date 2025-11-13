import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '../components/ui/dialog';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card';
import { toast } from 'sonner';
import { UserPlus, LogOut, Users, Calendar } from 'lucide-react';
import api from '../utils/api';

const Dashboard = ({ user, onLogout }) => {
  const navigate = useNavigate();
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddPatient, setShowAddPatient] = useState(false);
  const [newPatient, setNewPatient] = useState({
    patient_name: '',
    patient_id: '',
    age: '',
    gender: 'Male',
    weight: '',
    height: '',
    heightUnit: 'cm',
    sepsis: 'NO',
    monitoring_method: 'Nasal',
    condition: '',
    admission_date: new Date().toISOString().slice(0, 16),
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchPatients();
  }, []);

  const fetchPatients = async () => {
    try {
      const response = await api.get('/patients');
      setPatients(response.data);
    } catch (error) {
      console.error('Error fetching patients:', error);
      toast.error('Failed to load patients');
    } finally {
      setLoading(false);
    }
  };

  const handleAddPatient = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const conditionText = `Weight: ${newPatient.weight}kg, Height: ${newPatient.height}${newPatient.heightUnit}, Sepsis: ${newPatient.sepsis}, Monitoring: ${newPatient.monitoring_method}`;
      
      const patientData = {
        patient_name: newPatient.patient_name,
        patient_id: newPatient.patient_id,
        age: parseInt(newPatient.age),
        gender: newPatient.gender,
        condition: conditionText,
        admission_date: new Date(newPatient.admission_date).toISOString(),
      };

      const response = await api.post('/patients', patientData);
      setPatients([response.data, ...patients]);
      toast.success('Patient added successfully!');
      setShowAddPatient(false);
      setNewPatient({
        patient_name: '',
        patient_id: '',
        age: '',
        gender: 'Male',
        weight: '',
        height: '',
        heightUnit: 'cm',
        sepsis: 'NO',
        monitoring_method: 'Nasal',
        condition: '',
        admission_date: new Date().toISOString().slice(0, 16),
      });
    } catch (error) {
      console.error('Error adding patient:', error);
      toast.error(error.response?.data?.detail || 'Failed to add patient');
    } finally {
      setSubmitting(false);
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-4">
              <img
                src="https://customer-assets.emergentagent.com/job_trial-vitals-tracker/artifacts/wwgmbv4l_1639741901981%20%281%29.jpg"
                alt="Yantram Medtech Logo"
                className="h-12 w-auto"
                data-testid="company-logo"
              />
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-blue-600" data-testid="dashboard-title">
                  Clinical Trial app for MAMC
                </h1>
                <p className="text-sm text-gray-600" data-testid="company-name">Yantram Medtech Pvt Ltd</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right hidden sm:block">
                <p className="text-sm font-medium text-gray-700" data-testid="user-name">{user?.full_name}</p>
                <p className="text-xs text-gray-500" data-testid="user-email">{user?.email}</p>
              </div>
              <Button
                onClick={onLogout}
                variant="outline"
                className="flex items-center gap-2"
                data-testid="logout-button"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Logout</span>
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats and Add Patient */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div className="flex items-center gap-2">
            <Users className="h-6 w-6 text-blue-600" />
            <h2 className="text-2xl font-bold text-gray-800" data-testid="patients-count">
              Patients ({patients.length})
            </h2>
          </div>
          <Dialog open={showAddPatient} onOpenChange={setShowAddPatient}>
            <DialogTrigger asChild>
              <Button className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700" data-testid="add-patient-button">
                <UserPlus className="h-4 w-4" />
                Add Patient
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto" data-testid="add-patient-dialog">
              <DialogHeader>
                <DialogTitle>Add New Patient</DialogTitle>
                <DialogDescription>
                  Enter patient details to add them to the clinical trial.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleAddPatient} className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label htmlFor="patient_name">Patient Name *</Label>
                  <Input
                    id="patient_name"
                    value={newPatient.patient_name}
                    onChange={(e) =>
                      setNewPatient({ ...newPatient, patient_name: e.target.value })
                    }
                    required
                    data-testid="patient-name-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="patient_id">Patient ID *</Label>
                  <Input
                    id="patient_id"
                    value={newPatient.patient_id}
                    onChange={(e) =>
                      setNewPatient({ ...newPatient, patient_id: e.target.value })
                    }
                    required
                    data-testid="patient-id-input"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="age">Age *</Label>
                    <Input
                      id="age"
                      type="number"
                      min="0"
                      max="150"
                      value={newPatient.age}
                      onChange={(e) =>
                        setNewPatient({ ...newPatient, age: e.target.value })
                      }
                      required
                      data-testid="patient-age-input"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="gender">Gender *</Label>
                    <select
                      id="gender"
                      value={newPatient.gender}
                      onChange={(e) =>
                        setNewPatient({ ...newPatient, gender: e.target.value })
                      }
                      className="w-full h-10 px-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      required
                      data-testid="patient-gender-select"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="condition">Condition</Label>
                  <Input
                    id="condition"
                    value={newPatient.condition}
                    onChange={(e) =>
                      setNewPatient({ ...newPatient, condition: e.target.value })
                    }
                    data-testid="patient-condition-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="admission_date">Admission Date *</Label>
                  <Input
                    id="admission_date"
                    type="datetime-local"
                    value={newPatient.admission_date}
                    onChange={(e) =>
                      setNewPatient({ ...newPatient, admission_date: e.target.value })
                    }
                    required
                    data-testid="patient-admission-date-input"
                  />
                </div>
                <div className="flex justify-end gap-3 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowAddPatient(false)}
                    data-testid="cancel-add-patient-button"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={submitting}
                    className="bg-blue-600 hover:bg-blue-700"
                    data-testid="submit-add-patient-button"
                  >
                    {submitting ? 'Adding...' : 'Add Patient'}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Patients List */}
        {loading ? (
          <div className="flex justify-center items-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          </div>
        ) : patients.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Users className="h-16 w-16 text-gray-300 mb-4" />
              <h3 className="text-lg font-semibold text-gray-600 mb-2">No patients yet</h3>
              <p className="text-gray-500 text-center mb-4">
                Add your first patient to start tracking vital readings.
              </p>
              <Button
                onClick={() => setShowAddPatient(true)}
                className="bg-blue-600 hover:bg-blue-700"
              >
                <UserPlus className="h-4 w-4 mr-2" />
                Add First Patient
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" data-testid="patients-list">
            {patients.map((patient) => (
              <Card
                key={patient.id}
                className="hover:shadow-lg transition-shadow cursor-pointer"
                onClick={() => navigate(`/patient/${patient.id}`)}
                data-testid={`patient-card-${patient.patient_id}`}
              >
                <CardHeader>
                  <CardTitle className="text-lg" data-testid={`patient-name-${patient.patient_id}`}>{patient.patient_name}</CardTitle>
                  <CardDescription data-testid={`patient-id-${patient.patient_id}`}>ID: {patient.patient_id}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Age:</span>
                      <span className="font-medium">{patient.age} years</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Gender:</span>
                      <span className="font-medium">{patient.gender}</span>
                    </div>
                    {patient.condition && (
                      <div className="flex justify-between">
                        <span className="text-gray-600">Condition:</span>
                        <span className="font-medium">{patient.condition}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-gray-500 pt-2 border-t">
                      <Calendar className="h-4 w-4" />
                      <span>Admitted: {formatDate(patient.admission_date)}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default Dashboard;
