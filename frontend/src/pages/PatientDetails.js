import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Textarea } from '../components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { toast } from 'sonner';
import { ArrowLeft, Plus, Download, LogOut, Trash2 } from 'lucide-react';
import api from '../utils/api';

const PatientDetails = ({ user, onLogout }) => {
  const navigate = useNavigate();
  const { patientId } = useParams();
  const [patient, setPatient] = useState(null);
  const [vitals, setVitals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [saving, setSaving] = useState(false);
  
  // Multiple vitals entries for batch add
  const [vitalEntries, setVitalEntries] = useState([createEmptyVital()]);

  function createEmptyVital() {
    return {
      time_of_reading: new Date().toISOString().slice(0, 16),
      trial_device_reading: '',
      probe_reading: '',
      room_temperature: '',
      body_temperature: '',
      heart_rate: '',
      spo2: '',
      blood_pressure: '',
      medications_given: '',
    };
  }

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

  const handleAddRow = () => {
    setVitalEntries([...vitalEntries, createEmptyVital()]);
  };

  const handleRemoveRow = (index) => {
    if (vitalEntries.length > 1) {
      const newEntries = vitalEntries.filter((_, i) => i !== index);
      setVitalEntries(newEntries);
    }
  };

  const handleFieldChange = (index, field, value) => {
    const newEntries = [...vitalEntries];
    newEntries[index][field] = value;
    setVitalEntries(newEntries);
  };

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      const promises = vitalEntries.map(entry => {
        const vitalData = {
          patient_id: patientId,
          time_of_reading: new Date(entry.time_of_reading).toISOString(),
          trial_device_reading: entry.trial_device_reading ? parseFloat(entry.trial_device_reading) : null,
          probe_reading: entry.probe_reading ? parseFloat(entry.probe_reading) : null,
          room_temperature: entry.room_temperature ? parseFloat(entry.room_temperature) : null,
          body_temperature: entry.body_temperature ? parseFloat(entry.body_temperature) : null,
          heart_rate: entry.heart_rate ? parseInt(entry.heart_rate) : null,
          spo2: entry.spo2 ? parseFloat(entry.spo2) : null,
          blood_pressure: entry.blood_pressure || null,
          medications_given: entry.medications_given || null,
        };
        return api.post('/vitals', vitalData);
      });

      await Promise.all(promises);
      toast.success(`${vitalEntries.length} vital reading(s) saved successfully!`);
      
      // Refresh vitals list
      const vitalsResponse = await api.get(`/vitals/patient/${patientId}`);
      setVitals(vitalsResponse.data);
      
      // Reset form with one empty entry
      setVitalEntries([createEmptyVital()]);
    } catch (error) {
      console.error('Error saving vitals:', error);
      toast.error('Failed to save vital readings');
    } finally {
      setSaving(false);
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
                <p className="text-sm text-gray-600" data-testid="patient-id">Patient ID: {patient.patient_id}</p>
              </div>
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
                <div className="col-span-2">
                  <p className="text-sm text-gray-600">Details</p>
                  <p className="font-medium text-sm">{patient.condition}</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Log Vitals Section */}
        <Card className="mb-6">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-xl">Log Vital Readings</CardTitle>
              <div className="flex gap-2">
                <Button
                  onClick={handleAddRow}
                  variant="outline"
                  className="flex items-center gap-2"
                  data-testid="add-row-button"
                >
                  <Plus className="h-4 w-4" />
                  Add Row
                </Button>
                <Button
                  onClick={handleSaveAll}
                  disabled={saving}
                  className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700"
                  data-testid="save-all-button"
                >
                  {saving ? 'Saving...' : `Save All (${vitalEntries.length})`}
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto responsive-table">
              <table className="min-w-full border-collapse">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="border border-gray-300 px-2 py-2 text-xs font-semibold text-gray-700">Time of each trial device (NV Core) sample taken</th>
                    <th className="border border-gray-300 px-2 py-2 text-xs font-semibold text-gray-700">Trial device (NV Core) Reading (°C)</th>
                    <th className="border border-gray-300 px-2 py-2 text-xs font-semibold text-gray-700">Rectal/Oesophageal/Nasal Reading (°C)</th>
                    <th className="border border-gray-300 px-2 py-2 text-xs font-semibold text-gray-700 bg-blue-50">Thermometer Readings - Room Temperature (°C)</th>
                    <th className="border border-gray-300 px-2 py-2 text-xs font-semibold text-gray-700 bg-blue-50">Thermometer Readings - Body Temperature (°C)</th>
                    <th className="border border-gray-300 px-2 py-2 text-xs font-semibold text-gray-700">Heart Rate (bpm)</th>
                    <th className="border border-gray-300 px-2 py-2 text-xs font-semibold text-gray-700">SpO2 (in %)</th>
                    <th className="border border-gray-300 px-2 py-2 text-xs font-semibold text-gray-700">BP (mm Hg)</th>
                    <th className="border border-gray-300 px-2 py-2 text-xs font-semibold text-gray-700">Medications Given</th>
                    <th className="border border-gray-300 px-2 py-2 text-xs font-semibold text-gray-700">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {vitalEntries.map((entry, index) => (
                    <tr key={index} data-testid={`vital-entry-row-${index}`}>
                      <td className="border border-gray-300 p-1">
                        <Input
                          type="datetime-local"
                          value={entry.time_of_reading}
                          onChange={(e) => handleFieldChange(index, 'time_of_reading', e.target.value)}
                          className="w-40 h-9 text-xs"
                          data-testid={`time-input-${index}`}
                        />
                      </td>
                      <td className="border border-gray-300 p-1">
                        <Input
                          type="number"
                          step="0.1"
                          value={entry.trial_device_reading}
                          onChange={(e) => handleFieldChange(index, 'trial_device_reading', e.target.value)}
                          placeholder="36.5"
                          className="w-20 h-9 text-xs"
                          data-testid={`trial-device-input-${index}`}
                        />
                      </td>
                      <td className="border border-gray-300 p-1">
                        <Input
                          type="number"
                          step="0.1"
                          value={entry.probe_reading}
                          onChange={(e) => handleFieldChange(index, 'probe_reading', e.target.value)}
                          placeholder="37.0"
                          className="w-20 h-9 text-xs"
                          data-testid={`probe-input-${index}`}
                        />
                      </td>
                      <td className="border border-gray-300 p-1 bg-blue-50">
                        <Input
                          type="number"
                          step="0.1"
                          value={entry.room_temperature}
                          onChange={(e) => handleFieldChange(index, 'room_temperature', e.target.value)}
                          placeholder="22.5"
                          className="w-20 h-9 text-xs"
                          data-testid={`room-temp-input-${index}`}
                        />
                      </td>
                      <td className="border border-gray-300 p-1 bg-blue-50">
                        <Input
                          type="number"
                          step="0.1"
                          value={entry.body_temperature}
                          onChange={(e) => handleFieldChange(index, 'body_temperature', e.target.value)}
                          placeholder="36.8"
                          className="w-20 h-9 text-xs"
                          data-testid={`body-temp-input-${index}`}
                        />
                      </td>
                      <td className="border border-gray-300 p-1">
                        <Input
                          type="number"
                          value={entry.heart_rate}
                          onChange={(e) => handleFieldChange(index, 'heart_rate', e.target.value)}
                          placeholder="72"
                          className="w-16 h-9 text-xs"
                          data-testid={`heart-rate-input-${index}`}
                        />
                      </td>
                      <td className="border border-gray-300 p-1">
                        <Input
                          type="number"
                          step="0.1"
                          value={entry.spo2}
                          onChange={(e) => handleFieldChange(index, 'spo2', e.target.value)}
                          placeholder="98"
                          className="w-16 h-9 text-xs"
                          data-testid={`spo2-input-${index}`}
                        />
                      </td>
                      <td className="border border-gray-300 p-1">
                        <Input
                          value={entry.blood_pressure}
                          onChange={(e) => handleFieldChange(index, 'blood_pressure', e.target.value)}
                          placeholder="120/80"
                          className="w-24 h-9 text-xs"
                          data-testid={`bp-input-${index}`}
                        />
                      </td>
                      <td className="border border-gray-300 p-1">
                        <Input
                          value={entry.medications_given}
                          onChange={(e) => handleFieldChange(index, 'medications_given', e.target.value)}
                          placeholder="Medications"
                          className="w-32 h-9 text-xs"
                          data-testid={`medications-input-${index}`}
                        />
                      </td>
                      <td className="border border-gray-300 p-1 text-center">
                        <Button
                          onClick={() => handleRemoveRow(index)}
                          disabled={vitalEntries.length === 1}
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                          data-testid={`delete-row-${index}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Historical Vitals */}
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Historical Vital Readings ({vitals.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {vitals.length === 0 ? (
              <p className="text-center text-gray-500 py-8">No vital readings recorded yet</p>
            ) : (
              <div className="overflow-x-auto responsive-table">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">S/N</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Time</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Trial Device (°C)</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Probe (°C)</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase bg-blue-50">Room Temp (°C)</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase bg-blue-50">Body Temp (°C)</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Heart Rate</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">SpO2 (%)</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">BP</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Medications</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {vitals.map((vital, index) => (
                      <tr key={vital.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-sm">{vitals.length - index}</td>
                        <td className="px-4 py-3 text-sm whitespace-nowrap">{formatDateTime(vital.time_of_reading)}</td>
                        <td className="px-4 py-3 text-sm">{vital.trial_device_reading ?? '-'}</td>
                        <td className="px-4 py-3 text-sm">{vital.probe_reading ?? '-'}</td>
                        <td className="px-4 py-3 text-sm bg-blue-50">{vital.room_temperature ?? '-'}</td>
                        <td className="px-4 py-3 text-sm bg-blue-50">{vital.body_temperature ?? '-'}</td>
                        <td className="px-4 py-3 text-sm">{vital.heart_rate ?? '-'}</td>
                        <td className="px-4 py-3 text-sm">{vital.spo2 ?? '-'}</td>
                        <td className="px-4 py-3 text-sm">{vital.blood_pressure ?? '-'}</td>
                        <td className="px-4 py-3 text-sm max-w-xs truncate">{vital.medications_given ?? '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default PatientDetails;
