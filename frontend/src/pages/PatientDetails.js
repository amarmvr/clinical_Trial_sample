import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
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
import {
  ArrowLeft,
  Plus,
  Download,
  LogOut,
  Activity,
  Thermometer,
  Heart,
  Droplet,
  Pill,
} from 'lucide-react';
import api from '../utils/api';

const PatientDetails = ({ user, onLogout }) => {
  const navigate = useNavigate();
  const { patientId } = useParams();
  const [patient, setPatient] = useState(null);
  const [vitals, setVitals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddVital, setShowAddVital] = useState(false);
  const [newVital, setNewVital] = useState({
    time_of_reading: new Date().toISOString().slice(0, 16),
    trial_device_reading: '',
    probe_reading: '',
    room_temperature: '',
    body_temperature: '',
    heart_rate: '',
    spo2: '',
    blood_pressure: '',
    medications_given: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    fetchPatientData();
  }, [patientId]);

  const fetchPatientData = async () => {
    try {
      const [patientResponse, vitalsResponse] = await Promise.all([
        api.get(`/patients/${patientId}`),
        api.get(`/vitals/patient/${patientId}`),
      ]);
      setPatient(patientResponse.data);
      setVitals(vitalsResponse.data);
    } catch (error) {
      console.error('Error fetching patient data:', error);
      toast.error('Failed to load patient data');
    } finally {
      setLoading(false);
    }
  };

  const handleAddVital = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const vitalData = {
        patient_id: patientId,
        time_of_reading: new Date(newVital.time_of_reading).toISOString(),
        trial_device_reading: newVital.trial_device_reading
          ? parseFloat(newVital.trial_device_reading)
          : null,
        probe_reading: newVital.probe_reading
          ? parseFloat(newVital.probe_reading)
          : null,
        room_temperature: newVital.room_temperature
          ? parseFloat(newVital.room_temperature)
          : null,
        body_temperature: newVital.body_temperature
          ? parseFloat(newVital.body_temperature)
          : null,
        heart_rate: newVital.heart_rate ? parseInt(newVital.heart_rate) : null,
        spo2: newVital.spo2 ? parseFloat(newVital.spo2) : null,
        blood_pressure: newVital.blood_pressure || null,
        medications_given: newVital.medications_given || null,
      };

      const response = await api.post('/vitals', vitalData);
      setVitals([response.data, ...vitals]);
      toast.success('Vital reading added successfully!');
      setShowAddVital(false);
      setNewVital({
        time_of_reading: new Date().toISOString().slice(0, 16),
        trial_device_reading: '',
        probe_reading: '',
        room_temperature: '',
        body_temperature: '',
        heart_rate: '',
        spo2: '',
        blood_pressure: '',
        medications_given: '',
      });
    } catch (error) {
      console.error('Error adding vital:', error);
      toast.error(error.response?.data?.detail || 'Failed to add vital reading');
    } finally {
      setSubmitting(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const response = await api.get(`/export/patient/${patientId}`, {
        responseType: 'blob',
      });
      
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `patient_${patient.patient_id}_vitals.csv`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(url);
      
      toast.success('Report downloaded successfully!');
    } catch (error) {
      console.error('Error exporting data:', error);
      toast.error('Failed to export report');
    } finally {
      setExporting(false);
    }
  };

  const formatDateTime = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!patient) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <p className="text-xl text-gray-600 mb-4">Patient not found</p>
        <Button onClick={() => navigate('/dashboard')}>Back to Dashboard</Button>
      </div>
    );
  }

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
                <h1 className="text-xl sm:text-2xl font-bold text-blue-600" data-testid="app-title">
                  Clinical Trial app for MAMC
                </h1>
                <p className="text-sm text-gray-600">Yantram Medtech Pvt Ltd</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right hidden sm:block">
                <p className="text-sm font-medium text-gray-700">{user?.full_name}</p>
                <p className="text-xs text-gray-500">{user?.email}</p>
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
        {/* Back Button */}
        <Button
          onClick={() => navigate('/dashboard')}
          variant="outline"
          className="mb-6 flex items-center gap-2"
          data-testid="back-to-dashboard-button"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Button>

        {/* Patient Info Card */}
        <Card className="mb-6" data-testid="patient-info-card">
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <CardTitle className="text-2xl" data-testid="patient-name">{patient.patient_name}</CardTitle>
                <CardDescription data-testid="patient-id">Patient ID: {patient.patient_id}</CardDescription>
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={handleExport}
                  disabled={exporting || vitals.length === 0}
                  className="flex items-center gap-2 bg-green-600 hover:bg-green-700"
                  data-testid="export-button"
                >
                  <Download className="h-4 w-4" />
                  {exporting ? 'Exporting...' : 'Export Report'}
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <p className="text-sm text-gray-600">Age</p>
                <p className="font-medium">{patient.age} years</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Gender</p>
                <p className="font-medium">{patient.gender}</p>
              </div>
              {patient.condition && (
                <div>
                  <p className="text-sm text-gray-600">Condition</p>
                  <p className="font-medium">{patient.condition}</p>
                </div>
              )}
              <div>
                <p className="text-sm text-gray-600">Admitted</p>
                <p className="font-medium">
                  {new Date(patient.admission_date).toLocaleDateString('en-IN')}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Vitals Section */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div className="flex items-center gap-2">
            <Activity className="h-6 w-6 text-blue-600" />
            <h2 className="text-2xl font-bold text-gray-800" data-testid="vitals-count">
              Vital Readings ({vitals.length})
            </h2>
          </div>
          <Dialog open={showAddVital} onOpenChange={setShowAddVital}>
            <DialogTrigger asChild>
              <Button className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700" data-testid="log-vitals-button">
                <Plus className="h-4 w-4" />
                Log Vitals
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto" data-testid="log-vitals-dialog">
              <DialogHeader>
                <DialogTitle>Log Vital Readings</DialogTitle>
                <DialogDescription>
                  Enter vital readings for {patient.patient_name}
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleAddVital} className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label htmlFor="time_of_reading">Time of Reading *</Label>
                  <Input
                    id="time_of_reading"
                    type="datetime-local"
                    value={newVital.time_of_reading}
                    onChange={(e) =>
                      setNewVital({ ...newVital, time_of_reading: e.target.value })
                    }
                    required
                    data-testid="time-of-reading-input"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="trial_device_reading">
                      Trial Device (NV Core) (°C)
                    </Label>
                    <Input
                      id="trial_device_reading"
                      type="number"
                      step="0.1"
                      value={newVital.trial_device_reading}
                      onChange={(e) =>
                        setNewVital({
                          ...newVital,
                          trial_device_reading: e.target.value,
                        })
                      }
                      placeholder="e.g., 36.5"
                      data-testid="trial-device-reading-input"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="probe_reading">
                      Probe Reading (esophageal/nasal/rectal) (°C)
                    </Label>
                    <Input
                      id="probe_reading"
                      type="number"
                      step="0.1"
                      value={newVital.probe_reading}
                      onChange={(e) =>
                        setNewVital({ ...newVital, probe_reading: e.target.value })
                      }
                      placeholder="e.g., 37.0"
                      data-testid="probe-reading-input"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="room_temperature">Room Temperature (°C)</Label>
                    <Input
                      id="room_temperature"
                      type="number"
                      step="0.1"
                      value={newVital.room_temperature}
                      onChange={(e) =>
                        setNewVital({ ...newVital, room_temperature: e.target.value })
                      }
                      placeholder="e.g., 22.5"
                      data-testid="room-temperature-input"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="body_temperature">Body Temperature (°C)</Label>
                    <Input
                      id="body_temperature"
                      type="number"
                      step="0.1"
                      value={newVital.body_temperature}
                      onChange={(e) =>
                        setNewVital({ ...newVital, body_temperature: e.target.value })
                      }
                      placeholder="e.g., 36.8"
                      data-testid="body-temperature-input"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="heart_rate">Heart Rate (bpm)</Label>
                    <Input
                      id="heart_rate"
                      type="number"
                      value={newVital.heart_rate}
                      onChange={(e) =>
                        setNewVital({ ...newVital, heart_rate: e.target.value })
                      }
                      placeholder="e.g., 72"
                      data-testid="heart-rate-input"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="spo2">SpO2 (%)</Label>
                    <Input
                      id="spo2"
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      value={newVital.spo2}
                      onChange={(e) =>
                        setNewVital({ ...newVital, spo2: e.target.value })
                      }
                      placeholder="e.g., 98"
                      data-testid="spo2-input"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="blood_pressure">Blood Pressure (mm Hg)</Label>
                  <Input
                    id="blood_pressure"
                    value={newVital.blood_pressure}
                    onChange={(e) =>
                      setNewVital({ ...newVital, blood_pressure: e.target.value })
                    }
                    placeholder="e.g., 120/80"
                    data-testid="blood-pressure-input"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="medications_given">Medications Given</Label>
                  <Textarea
                    id="medications_given"
                    value={newVital.medications_given}
                    onChange={(e) =>
                      setNewVital({ ...newVital, medications_given: e.target.value })
                    }
                    placeholder="List medications administered..."
                    rows={3}
                    data-testid="medications-given-input"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowAddVital(false)}
                    data-testid="cancel-log-vitals-button"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={submitting}
                    className="bg-blue-600 hover:bg-blue-700"
                    data-testid="submit-log-vitals-button"
                  >
                    {submitting ? 'Saving...' : 'Save Reading'}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Vitals Table */}
        {vitals.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Activity className="h-16 w-16 text-gray-300 mb-4" />
              <h3 className="text-lg font-semibold text-gray-600 mb-2">
                No vital readings yet
              </h3>
              <p className="text-gray-500 text-center mb-4">
                Start logging vital readings for this patient.
              </p>
              <Button
                onClick={() => setShowAddVital(true)}
                className="bg-blue-600 hover:bg-blue-700"
              >
                <Plus className="h-4 w-4 mr-2" />
                Log First Reading
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="bg-white rounded-lg shadow overflow-hidden">
            <div className="overflow-x-auto responsive-table" data-testid="vitals-table">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">
                      S/N
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">
                      Time of Reading
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">
                      Trial Device (NV Core) (°C)
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">
                      Probe Reading (°C)
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap bg-blue-50">
                      Room Temp (°C)
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap bg-blue-50">
                      Body Temp (°C)
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">
                      Heart Rate (bpm)
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">
                      SpO2 (%)
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">
                      BP (mm Hg)
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">
                      Medications
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {vitals.map((vital, index) => (
                    <tr key={vital.id} className="hover:bg-gray-50" data-testid={`vital-row-${index}`}>
                      <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900">
                        {vitals.length - index}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900">
                        {formatDateTime(vital.time_of_reading)}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900">
                        {vital.trial_device_reading ?? '-'}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900">
                        {vital.probe_reading ?? '-'}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900 bg-blue-50">
                        {vital.room_temperature ?? '-'}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900 bg-blue-50">
                        {vital.body_temperature ?? '-'}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900">
                        {vital.heart_rate ?? '-'}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900">
                        {vital.spo2 ?? '-'}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900">
                        {vital.blood_pressure ?? '-'}
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-900 max-w-xs truncate">
                        {vital.medications_given ?? '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default PatientDetails;
