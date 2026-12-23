import { fetchJson } from '../api/client';
import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Wheat,
  Play,
  Pause,
  CheckCircle2,
  Plus,
  ScanEye,
  AlertCircle,
  Calendar,
  Users,
  Trash2,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { HarvestOperationInfo, SectionInfo } from '../types';

export const HarvestOperations: React.FC = () => {
  const { user } = useAuth();
  const [operations, setOperations] = useState<HarvestOperationInfo[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [sections, setSections] = useState<SectionInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Create Operation Form
  const [showCreate, setShowCreate] = useState(false);
  const [secId, setSecId] = useState<string>('');
  const [targetKg, setTargetKg] = useState('');
  const [planOnly,setPlanOnly]=useState(false);
  const [manualOverride, setManualOverride] = useState(false);
  const [opNotes, setOpNotes] = useState('');

  // Daily Log Modal/Panel
  const [logOp, setLogOp] = useState<HarvestOperationInfo | null>(null);
  const [logDate, setLogDate] = useState(() => new Date().toLocaleDateString('sv-SE'));
  const [workersPresent, setWorkersPresent] = useState('0');
  const [workersAbsent, setWorkersAbsent] = useState('0');
  const [qtyKg, setQtyKg] = useState('');
  const [hours, setHours] = useState('8');
  const [logNotes, setLogNotes] = useState('');

  useEffect(() => {
    if (user) loadData();
  }, [user]);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [opsRes, estRes] = await Promise.all([
        api.getHarvestOperations(),
        api.getCurrentEstate(),
      ]);
      setOperations(opsRes.operations);
      setSummary(opsRes.summary);
      setSections(estRes.sections);
      if (estRes.sections.length > 0 && !secId) {
        setSecId(String(estRes.sections[0].id));
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load harvest operations');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateOp = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setError(null);
      await api.createHarvestOperation({
        section_id: parseInt(secId, 10),
        expected_target_kg: targetKg.trim() ? parseFloat(targetKg) : null,
        start_immediately: !planOnly,
        manual_override: manualOverride,
        notes: opNotes || undefined,
      });
      setShowCreate(false);
      setTargetKg('');
      setManualOverride(false);
      setOpNotes('');
      setSuccess(planOnly?'Target saved. Allocate a crew before starting.':'Harvest operation started.');
      loadData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleStatusChange = async (opId: number, status: string, exception=false) => {
    const notes=exception?window.prompt('Explain your field decision before starting this cycle'):undefined
    if(exception&&!notes?.trim())return
    if(status==='withdrawn'&&!window.confirm('Withdraw this unstarted target?'))return
    try {
      setError(null);
      await api.updateHarvestOperationStatus(opId, {
        status,
        release_workers: true, manual_override: exception, notes: notes||undefined,
      });
      setSuccess(
        status === 'withdrawn'?'Target withdrawn.':status === 'completed'
          ? 'Harvesting marked completed. Assigned workers released for reallocation & section flagged for re-analysis.'
          : `Operation status updated to ${status.replace('_', ' ')}.`
      );
      loadData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const [crewHint,setCrewHint]=useState('')
  useEffect(()=>{
    if(!logOp || !logDate)return
    let active=true
    fetchJson<{present:number;absent:number;unmarked:number;half_days:number}>('/api/seasons/roster/'+logOp.section_id+'?day='+logDate).then(r=>{
      if(!active)return
      setWorkersPresent(String(r.present))
      setWorkersAbsent(String(r.absent))
      setCrewHint('Current assignments with attendance on this date. '+r.unmarked+' unmarked assumed present, '+r.half_days+' half days. Explain corrections in notes.')
    }).catch(e=>{if(active)setCrewHint(e.message)})
    return ()=>{active=false}
  },[logOp,logDate])

  const openLogModal = (op: HarvestOperationInfo) => {
    setLogOp(op);
    setWorkersPresent(String(op.assigned_workers_live || op.assigned_workers_snapshot || 0));
    setWorkersAbsent('0');
    setQtyKg('');
    setHours('8');
    setLogNotes('');
  };

  const handleAddLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!logOp) return;
    try {
      setError(null);
      await api.addHarvestDailyLog(logOp.id, {
        log_date: logDate,
        workers_present: parseInt(workersPresent, 10) || 0,
        workers_absent: parseInt(workersAbsent, 10) || 0,
        quantity_kg: parseFloat(qtyKg) || 0,
        working_hours: parseFloat(hours) || 8,
        notes: logNotes || undefined,
      });
      setLogOp(null);
      setSuccess('Daily harvest log recorded.');
      loadData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto card-mobile p-8 text-center text-sm text-stone-600">
        Please sign in to manage harvest operations and daily harvest logs.
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-stone-900 flex items-center gap-2">
            <Wheat className="text-emerald-700" size={24} /> Harvest Operations & Daily Tracking
          </h1>
          <p className="text-xs text-stone-600 mt-1">
            Start section harvesting, record daily kilogram yields, complete cycles, and trigger post-harvest Faster R-CNN reassessment.
          </p>
        </div>

        <button
          onClick={() => setShowCreate(!showCreate)}
          className="btn-touch-primary py-2 px-4 text-xs flex items-center gap-1.5 self-start"
        >
          <Plus size={15} /> Start Harvest Operation
        </button>
      </div>

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs flex items-center gap-2">
          <AlertCircle size={16} /> {error}
        </div>
      )}
      {success && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center gap-2">
          <CheckCircle2 size={16} /> {success}
        </div>
      )}

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
          <div className="card-mobile">
            <span className="text-stone-500 block">In Progress</span>
            <span className="text-xl font-bold text-emerald-700">{summary.in_progress}</span>
          </div>
          <div className="card-mobile">
            <span className="text-stone-500 block">Paused</span>
            <span className="text-xl font-bold text-amber-700">{summary.paused}</span>
          </div>
          <div className="card-mobile">
            <span className="text-stone-500 block">Completed</span>
            <span className="text-xl font-bold text-stone-900">{summary.completed}</span>
          </div>
          <div className="card-mobile">
            <span className="text-stone-500 block">Current Cycle</span>
            <span className="text-xl font-bold text-emerald-700">{summary.current_cycle_harvested_kg ?? 0} kg</span>
          </div>
          <div className="card-mobile">
            <span className="text-stone-500 block">Cumulative All Cycles</span>
            <span className="text-xl font-bold text-rose-700">{summary.total_harvested_kg} kg</span>
          </div>
        </div>
      )}

      {/* Start Operation Form */}
      {showCreate && (
        <form onSubmit={handleCreateOp} className="card-mobile space-y-3 text-xs">
          <h2 className="font-bold text-stone-900 text-sm">Start New Section Harvest Operation</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-stone-700 mb-1">Estate Section *</label>
              <select
                value={secId}
                onChange={(e) => setSecId(e.target.value)}
                required
                className="w-full px-3 py-2 border border-stone-300 rounded-xl bg-stone-50"
              >
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.assigned_workers} workers assigned · {s.harvest_priority})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-stone-700 mb-1">Expected Target (kg, optional)</label>
              <input
                type="number"
                step="1"
                min="1"
                value={targetKg}
                onChange={(e) => setTargetKg(e.target.value)}
                placeholder="Leave blank if unknown"
                className="w-full px-3 py-2 border border-stone-300 rounded-xl bg-stone-50"
              />
            </div>
            <div>
              <label className="block font-semibold text-stone-700 mb-1">Notes</label>
              <input
                value={opNotes}
                onChange={(e) => setOpNotes(e.target.value)}
                placeholder="e.g. Selective ripe picking pass 1"
                className="w-full px-3 py-2 border border-stone-300 rounded-xl bg-stone-50"
              />
            </div>
          </div>

          <label className="flex gap-2"><input type="checkbox" checked={planOnly} onChange={e=>setPlanOnly(e.target.checked)}/>Save a target for labour planning before starting</label>
          <label className="inline-flex items-center gap-2 text-stone-700 cursor-pointer">
            <input
              type="checkbox"
              checked={manualOverride}
              onChange={(e) => setManualOverride(e.target.checked)}
              className="rounded border-stone-300"
            />
            Manual exception (explain the decision in Notes)
          </label>

          <div className="flex gap-2">
            <button type="submit" className="btn-touch-primary py-2 px-4 text-xs">
              {planOnly?'Save target':'Start operation'}
            </button>
            <button type="button" onClick={() => setShowCreate(false)} className="btn-touch-secondary py-2 px-4 text-xs">
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Operations List */}
      {loading && operations.length === 0 ? (
        <div className="p-8 text-center text-xs text-stone-500">Loading harvest operations…</div>
      ) : operations.length === 0 ? (
        <div className="card-mobile p-8 text-center text-xs text-stone-500">
          No harvest operations yet. Assign workers in Labour Optimisation and click "Start Harvest Operation".
        </div>
      ) : (
        <div className="space-y-4">
          {operations.map((op) => (
            <div key={op.id} className="card-mobile space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Link to={`/estate/sections/${op.section_id}`} className="font-bold text-stone-900 hover:underline">
                      {op.section_name}
                    </Link>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
                        op.status === 'in_progress'
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : op.status === 'completed'
                          ? 'bg-stone-100 text-stone-800 border border-stone-300'
                          : op.status === 'paused'
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : 'bg-sky-50 text-sky-800'
                      }`}
                    >
                      {op.status.replace('_', ' ')}
                    </span>
                    {op.needs_reanalysis && (
                      <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-800 border border-rose-200 text-[11px] font-semibold">
                        Re-Analysis Required
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-stone-500 mt-0.5">
                    Cycle #{op.cycle_number ?? 1} (Op #{op.id}) · Started: {op.start_date ? new Date(op.start_date).toLocaleDateString() : 'Not started'}
                    {op.completed_at && ` · Completed: ${new Date(op.completed_at).toLocaleDateString()}`}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 text-xs">
                  {op.status === 'in_progress' && (
                    <button
                      onClick={() => openLogModal(op)}
                      className="px-3 py-1.5 bg-estate-800 hover:bg-estate-900 text-white rounded-lg font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Calendar size={13} /> Log Daily Harvest
                    </button>
                  )}
                  {op.status === 'in_progress' && (
                    <>
                      <button
                        onClick={() => handleStatusChange(op.id, 'paused')}
                        className="px-3 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-900 rounded-lg font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Pause size={13} /> Pause
                      </button>
                      <button
                        onClick={() => handleStatusChange(op.id, 'completed')}
                        className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 size={13} /> Complete
                      </button>
                    </>
                  )}
                  {(op.status === 'paused' || op.status === 'ready_to_start' || op.status === 'not_started') && (
                    <button
                      onClick={() => handleStatusChange(op.id, 'in_progress')}
                      className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Play size={13} /> Resume / Start
                    </button>
                  )}
                  {(op.status==='not_started'||op.status==='ready_to_start')&& <>
                    <button className="btn-touch-secondary p-2" onClick={()=>handleStatusChange(op.id,'in_progress',true)}>Start with exception</button>
                    {!op.start_date&&<button className="btn-touch-secondary p-2" onClick={()=>handleStatusChange(op.id,'withdrawn')}>Withdraw target</button>}
                  </>}
                  {op.status==='paused'&&<button className="btn-touch-secondary p-2" onClick={()=>handleStatusChange(op.id,'ready_to_start')}>Return to labour planning</button>}
                  {op.status === 'completed' && (
                    <Link
                      to={`/analysis?sectionId=${op.section_id}`}
                      className="px-3 py-1.5 bg-rose-700 hover:bg-rose-800 text-white rounded-lg font-semibold flex items-center gap-1"
                    >
                      <ScanEye size={13} /> Re-Analyze Section
                    </Link>
                  )}
                </div>
              </div>

              {/* Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 p-3 rounded-xl bg-stone-50 border border-stone-200 text-xs">
                <div>
                  <span className="text-[10px] text-stone-500 block">Harvested</span>
                  <span className="font-bold text-stone-900">{op.actual_harvested_kg} kg</span>
                </div>
                <div>
                  <span className="text-[10px] text-stone-500 block">Target / Remaining</span>
                  <span className="font-semibold text-stone-800">
                    {op.expected_target_kg ? `${op.expected_target_kg} kg (${op.remaining_kg} rem)` : 'No target set'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-stone-500 block">Progress</span>
                  <span className="font-semibold text-emerald-700">
                    {op.progress_pct !== null ? `${op.progress_pct}%` : 'N/A'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-stone-500 block">Working Days</span>
                  <span className="font-semibold text-stone-900">{op.total_working_days} days ({op.total_worker_days} w-days)</span>
                </div>
                <div>
                  <span className="text-[10px] text-stone-500 block">Avg / Worker-Day</span>
                  <span className="font-semibold text-stone-900">{op.avg_kg_per_worker_day} kg</span>
                </div>
                <div>
                  <span className="text-[10px] text-stone-500 block flex items-center gap-1"><Users size={10} /> Live Assigned</span>
                  <span className="font-semibold text-stone-900">{op.assigned_workers_live}</span>
                </div>
              </div>

              {/* Daily logs preview */}
              {op.daily_logs.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-[11px] text-left">
                    <thead>
                      <tr className="text-stone-500 border-b border-stone-200">
                        <th className="py-1.5 pr-3">Date</th>
                        <th className="py-1.5 pr-3">Present / Absent</th>
                        <th className="py-1.5 pr-3">Harvested</th>
                        <th className="py-1.5 pr-3">Hours</th>
                        <th className="py-1.5 pr-3">Notes</th>
                        <th className="py-1.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {op.daily_logs.slice(0, 5).map((l) => (
                        <tr key={l.id}>
                          <td className="py-1.5 pr-3 font-medium">{l.log_date}</td>
                          <td className="py-1.5 pr-3">{l.workers_present} / {l.workers_absent}</td>
                          <td className="py-1.5 pr-3 font-bold text-emerald-800">{l.quantity_kg} kg</td>
                          <td className="py-1.5 pr-3">{l.working_hours}h</td>
                          <td className="py-1.5 pr-3 text-stone-600">{l.notes || '—'}</td>
                          <td className="py-1.5 text-right">
                            <button
                              onClick={async () => {
                                const reason=window.prompt('Reason for reversing this daily log?')
                                if(!reason?.trim())return
                                try { await api.deleteHarvestDailyLog(l.id,reason); } catch(e){setError((e as Error).message);return}
                                loadData();
                              }}
                              className="p-1 text-stone-400 hover:text-rose-600 cursor-pointer"
                              disabled={op.status==='completed'} title={op.status==='completed'?'Completed logs are locked':'Delete log'}
                            >
                              <Trash2 size={12} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Daily Log Modal */}
      {logOp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={() => setLogOp(null)}>
          <form
            onSubmit={handleAddLog}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-2xl p-6 space-y-4 text-xs shadow-2xl"
          >
            <h3 className="text-base font-bold text-stone-900">Record Daily Harvest — {logOp.section_name}</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Date</label>
                <input type="date" value={logDate} onChange={(e) => setLogDate(e.target.value)} required className="w-full px-3 py-2 border border-stone-300 rounded-xl" />
              </div>
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Quantity Harvested (kg) *</label>
                <input type="number" step="0.1" min="0" value={qtyKg} onChange={(e) => setQtyKg(e.target.value)} required className="w-full px-3 py-2 border border-stone-300 rounded-xl" />
              </div>
              <p className="col-span-full text-xs text-stone-600">{crewHint}</p>
              {error&&<p role="alert" className="col-span-full text-red-700">{error}</p>}
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Workers Present</label>
                <input type="number" min="0" value={workersPresent} onChange={(e) => setWorkersPresent(e.target.value)} required className="w-full px-3 py-2 border border-stone-300 rounded-xl" />
              </div>
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Workers Absent</label>
                <input type="number" min="0" value={workersAbsent} onChange={(e) => setWorkersAbsent(e.target.value)} className="w-full px-3 py-2 border border-stone-300 rounded-xl" />
              </div>
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Working Hours</label>
                <input type="number" step="0.5" min="0.5" max="24" value={hours} onChange={(e) => setHours(e.target.value)} required className="w-full px-3 py-2 border border-stone-300 rounded-xl" />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-stone-700 mb-1">Observations / Notes</label>
              <input value={logNotes} onChange={(e) => setLogNotes(e.target.value)} placeholder="e.g. Good berry density on upper branches" className="w-full px-3 py-2 border border-stone-300 rounded-xl" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setLogOp(null)} className="btn-touch-secondary py-2 px-4 text-xs">Cancel</button>
              <button type="submit" className="btn-touch-primary py-2 px-4 text-xs">Save Daily Log</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
