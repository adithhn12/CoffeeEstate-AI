import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import {

  ScanEye,

  Camera,

  Image as ImageIcon,

  CheckCircle2,

  AlertCircle,

  Clock,

  Sliders,

  Trash2,

  ChevronDown,

  ChevronUp,

  X,

  Info,

  ZoomIn,

  TrendingUp,

  Droplets,

  Calendar,

  AlertTriangle,

  ClipboardList,

  LogIn,

  Leaf,

  Trees

} from 'lucide-react';

import { api } from '../api/client';

import { ImageAnalysis, BatchAnalysisResponse, SectionInfo } from '../types';

import { useAuth } from '../context/AuthContext';



const MAX_HISTORY_DISPLAY = 5;



export const RipenessAnalysis: React.FC = () => {

  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [points,setPoints]=useState<string[]>([])
  const [boxes,showBoxes]=useState(true)
  const [labels,showLabels]=useState(false)
  const [fruitClass,setFruitClass]=useState('all')
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);

  const [filePreviews, setFilePreviews] = useState<string[]>([]);

  const [isDragging, setIsDragging] = useState(false);

  const [confidence, setConfidence] = useState<number>(0.25);

  const [analysisMode, setAnalysisMode] = useState<'branch' | 'whole_plant'>('branch');

  const [showAdvanced, setShowAdvanced] = useState(false);

  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const [analysisResult, setAnalysisResult] = useState<BatchAnalysisResponse | null>(null);

  const [history, setHistory] = useState<ImageAnalysis[]>([]);

  const [selectedHistoryItem, setSelectedHistoryItem] = useState<ImageAnalysis | null>(null);
  const [sections, setSections] = useState<SectionInfo[]>([]);
  const [selectedSectionId, setSelectedSectionId] = useState<number | 'general' | null>(null);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [zoomModalOpen, setZoomModalOpen] = useState(false);



  const fileInputRef = useRef<HTMLInputElement>(null);

  // Accept files forwarded from the landing page quick upload box
  useEffect(() => {
    const state = location.state as { preloadedFiles?: File[] } | null;
    if (state?.preloadedFiles && state.preloadedFiles.length > 0) {
      const files = state.preloadedFiles;
      setPoints([]); setSelectedFiles(files);
      setFilePreviews(files.map((f) => URL.createObjectURL(f)));
      setErrorMsg(null);
      navigate(location.pathname + location.search, { replace: true, state: null });
    }
  }, [location.pathname, location.search, location.state, navigate]);



  // If user logs out, reset mode to branch

  useEffect(() => {
    if (!user) {
      setAnalysisMode('branch');
      setSections([]);
      setSelectedSectionId(null);
    } else {
      api.getSettings().then(cfg=>setConfidence(cfg.default_confidence_threshold)).catch(()=>{})
      api.getCurrentEstate().then((res) => {
        setSections(res.sections);
        const paramId = searchParams.get('sectionId');
        const parsedParam = paramId ? parseInt(paramId, 10) : null;
        if (parsedParam && res.sections.some((s) => s.id === parsedParam)) {
          setSelectedSectionId(parsedParam);
        } else if (res.sections.length > 0) {
          setSelectedSectionId((prev) => prev ?? res.sections[0].id);
        }
      }).catch(() => {});
    }
    loadHistory();
  }, [user]);



  const loadHistory = async (secFilter?: number) => {

    if (!user) {

      setHistory([]);

      return;

    }

    try {

      const h = await api.getAnalysisHistory(secFilter);

      const sorted = [...h].sort(

        (a, b) => new Date(b.analyzed_at).getTime() - new Date(a.analyzed_at).getTime()

      );

      const recent = sorted.slice(0, MAX_HISTORY_DISPLAY);

      setHistory(recent);

      if (recent.length > 0 && !selectedHistoryItem && !analysisResult) {

        setSelectedHistoryItem(recent[0]);

      }

    } catch (err) {

      console.error(err);

    }

  };



  const appendPhotos = (files: File[]) => {
    if (!files.length) return;
    const urls = files.map((file) => URL.createObjectURL(file));
    setSelectedFiles(previous => [...previous, ...files]);
    setFilePreviews(previous => [...previous, ...urls]);
    setErrorMsg(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    appendPhotos(Array.from(e.currentTarget.files ?? []));
    e.currentTarget.value = '';
  };

  const handleDropFiles = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (!e.dataTransfer.files || e.dataTransfer.files.length === 0) return;
    const files = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) {
      setErrorMsg('Please drop valid JPG or PNG branch photos.');
      return;
    }
    appendPhotos(files);
  };



  const handleRemoveSelectedFile = (idx: number) => {
    URL.revokeObjectURL(filePreviews[idx]);

    const updatedFiles = selectedFiles.filter((_, i) => i !== idx);

    const updatedUrls = filePreviews.filter((_, i) => i !== idx);

    setPoints(points.filter((_,i)=>i!==idx)); setSelectedFiles(updatedFiles);

    setFilePreviews(updatedUrls);

  };



  const handleAnalyze = async () => {

    if (selectedFiles.length === 0) {


      setErrorMsg(

        analysisMode === 'branch'

          ? 'Please select or take at least one coffee branch photo.'

          : 'Please select or take at least one whole coffee plant photo.'

      );


      return;

    }



    try {

      setIsAnalyzing(true);

      setErrorMsg(null);


      if (user && !selectedSectionId) {
        setErrorMsg('Please select an estate section or General Analysis before running analysis.');
        return;
      }

      const isGeneral = selectedSectionId === 'general';
      const effectiveMode = user ? analysisMode : 'branch';

      const res = await api.uploadAndAnalyze(
        user && !isGeneral ? (selectedSectionId as number) : null,
        selectedFiles,
        confidence,
        effectiveMode,
        !isGeneral,
        selectedFiles.map((_,i)=>points[i]||"")
      );


      setAnalysisResult(res);

      if (res.individual_results.length > 0) {

        setSelectedHistoryItem(res.individual_results[0]);

      }

      if (user) {
        loadHistory(selectedSectionId === 'general' ? undefined : (selectedSectionId ?? undefined));
        api.getCurrentEstate().then((e) => setSections(e.sections)).catch(() => {});
      }

    } catch (err: any) {

      setErrorMsg(err.message || 'Analysis failed. Please check image format.');

    } finally {

      setIsAnalyzing(false);

    }

  };



  const handleDeleteHistory = async (id: number) => {

    if (!confirm('Are you sure you want to remove this analysis record?')) return;

    try {

      await api.deleteAnalysis(id);

      if (selectedHistoryItem?.id === id) {

        setSelectedHistoryItem(null);

      }

      loadHistory(selectedSectionId === 'general' ? undefined : (selectedSectionId ?? undefined));
      if (user) {
        api.getCurrentEstate().then((e) => setSections(e.sections)).catch(() => {});
      }

    } catch (err: any) {

      alert(`Delete failed: ${err.message}`);

    }

  };



  const activeDisplayItem = selectedHistoryItem;



  // A photo describes visible fruit. The section decision uses the complete batch.
  const getExtendedRecommendations = (item: ImageAnalysis) => {
    const section = sections.find(s=>s.id===item.section_id)
    const current = section?.latest_analysis
    const risk = (item.evaluable_dark_brown_pct ?? item.dark_brown_pct) >= 15
    const yellow = section?.coffee_variety?.toLowerCase().includes('yellow bourbon')
    const share = yellow ? item.evaluable_yellow_pct ?? item.yellow_pct : item.evaluable_red_pct ?? item.red_pct
    const advice = risk ? 'Inspect and separate brown fruit' : 'Verify fruit colour on another plant'
    return {
      ripenessScore: item.plant_ripeness_score ?? 0,
      harvestMethod: advice,
      harvestWindow: section?.workflow_stage || 'Preview only',
      processingRoute: 'Check sorted fruit quality before selecting a processing route.',
      urgencyLabel: risk ? 'Overripe risk' : share+'% ripe in photo',
      urgencyBadge: risk ? 'text-amber-900 bg-amber-50' : 'text-emerald-900 bg-emerald-50',
      actionableSteps: current ? [
        'Current section assessment: '+section.harvest_priority+' ('+current.ripe_pct+'% ripe).',
        'Section photos: '+current.image_count+' of '+current.sample_goal+'. Photo spread: '+current.spread+' percentage points.',
        'Review the full section assessment before committing labour.'
      ] : ['Save photos from different plants across the section.']
    }
  }

  const recommendations = activeDisplayItem ? getExtendedRecommendations(activeDisplayItem) : null;



  return (

    <div className={`space-y-6 max-w-3xl mx-auto ${!user ? 'px-4 py-6 sm:px-6 sm:py-8' : ''}`}>

      {/* ================= 1. PAGE TITLE & EXPLANATION ================= */}

      <div>

        <h1 className="text-xl sm:text-2xl font-bold text-stone-900 tracking-tight">

          Coffee Cherry Ripeness Analysis

        </h1>

        <p className="text-sm text-stone-600 mt-1">

          Upload or capture branch photos to evaluate cherry maturation and receive harvesting recommendations.

        </p>

      </div>



      {/* ================= 2. UPLOAD & INPUT FORM ================= */}

      <div className="card-mobile p-4 sm:p-6 space-y-4">


        {/* Estate Section Selector — Includes General Preview option */}
        {user && (
          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
              Estate Section *
            </label>
            <select
              value={selectedSectionId ?? ''}
              onChange={(e) => {
                const raw = e.target.value;
                const nextId: number | 'general' | null =
                  raw === 'general' ? 'general' : raw ? parseInt(raw, 10) : null;
                setSelectedSectionId(nextId);
                if (user) loadHistory(nextId === 'general' ? undefined : (nextId ?? undefined));
              }}
              className="w-full px-3 py-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs font-semibold text-stone-900 focus:outline-none focus:border-emerald-700"
            >
              {sections.length === 0 && <option value="">Loading sections...</option>}
              {sections.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.name} ({sec.area_acres ? `${sec.area_acres} ac` : 'Unspecified area'} — {sec.freshness_status})
                </option>
              ))}
              <option value="general">General Analysis (Do not save to any section)</option>
            </select>
            {selectedSectionId === 'general' ? (
              <div className="mt-2 p-2.5 rounded-xl bg-stone-100 border border-stone-200 text-[11px] text-stone-700">
                General preview mode: Runs Faster R-CNN inference for inspection without saving to any section or affecting estate analytics.
              </div>
            ) : (() => {
              const activeSec = sections.find((s) => s.id === selectedSectionId);
              if (!activeSec || !activeSec.latest_analysis) return null;
              return (
                <div className="mt-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-950 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <strong>{activeSec.name} Latest assessment</strong> ({activeSec.latest_analysis.image_count} image{activeSec.latest_analysis.image_count === 1 ? '' : 's'}):{' '}
                    <strong>{activeSec.latest_analysis.ripe_pct}%</strong> Ripe ·{' '}
                    <strong>{activeSec.latest_analysis.semi_pct}%</strong> Semi-Ripe ·{' '}
                    <strong>{activeSec.latest_analysis.green_pct}%</strong> Unripe ·{' '}
                    <strong>{activeSec.latest_analysis.dark_brown_pct}%</strong> Overripe
                  </span>
                  <span className="font-semibold">{activeSec.latest_analysis.total_cherries} total cherries</span>
                </div>
              );
            })()}
          </div>
        )}

        {/* Analysis Scope Selector — Visible ONLY after login */}

        {user && (

          <div>

            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">

              Analysis Scope *

            </label>

            <div className="grid grid-cols-2 gap-2 p-1 bg-stone-100 rounded-xl border border-stone-200">

              <button

                type="button"

                onClick={() => setAnalysisMode('branch')}

                className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${

                  analysisMode === 'branch'

                    ? 'bg-white text-estate-950 shadow-xs ring-1 ring-stone-300'

                    : 'text-stone-600 hover:text-stone-900'

                }`}

              >

                <Leaf size={14} className="text-estate-800" />

                <span>Branch Close-up</span>

              </button>

              <button

                type="button"

                onClick={() => setAnalysisMode('whole_plant')}

                className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${

                  analysisMode === 'whole_plant'

                    ? 'bg-white text-estate-950 shadow-xs ring-1 ring-stone-300'

                    : 'text-stone-600 hover:text-stone-900'

                }`}

              >

                <Trees size={14} className="text-estate-800" />

                <span>Whole Plant / Canopy</span>

              </button>

            </div>

            <p className="text-[11px] text-stone-500 mt-1.5">

              {analysisMode === 'branch'

                ? 'Focuses on 1–2 close-up branches. Detects individual cherries with color-coded bounding boxes.'

                : 'Analyzes the entire visible bush using high-resolution tiling. Displays clean photo and collective ripeness.'}

            </p>

          </div>

        )}




        {/* Image Upload Area */}

        <div>

          <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">


            {user && analysisMode === 'whole_plant'

              ? 'Whole Coffee Plant Photos *'

              : 'Coffee Branch Photos *'}


          </label>



          <input

            ref={fileInputRef}

            type="file"

            accept="image/jpeg,image/png,image/jpg"

            multiple

            onChange={handleFileChange}

            className="hidden"

          />



          {filePreviews.length === 0 ? (

            <div

              onClick={() => fileInputRef.current?.click()}

              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDropFiles}

              className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-colors active:bg-estate-100/50 ${
                isDragging
                  ? 'border-estate-700 bg-estate-100/70'
                  : 'border-stone-300 hover:border-estate-700 bg-estate-50/40'
              }`}

            >

              <div className="w-14 h-14 rounded-2xl bg-white text-estate-900 shadow-xs flex items-center justify-center mx-auto mb-3 border border-stone-200">

                <Camera size={28} />

              </div>

              <div className="font-bold text-sm text-stone-900">

                Choose one or more photos

              </div>

              <p className="text-xs text-stone-500 mt-1">


                {user && analysisMode === 'whole_plant'

                  ? 'Supports wide photos of the whole coffee bush (JPG, PNG up to 15MB)'

                  : 'Supports clear branch photos (JPG, PNG up to 15MB)'}


              </p>

            </div>

          ) : (

            <div className="space-y-3" onDragOver={e => e.preventDefault()} onDrop={handleDropFiles}>
              <p className="text-sm font-medium">{selectedFiles.length} {selectedFiles.length === 1 ? "photo" : "photos"} selected</p>

              {/* Previews Grid */}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">

                {filePreviews.map((url, idx) => (

                  <div key={idx} className="relative rounded-xl overflow-hidden border border-stone-200 aspect-square bg-stone-100">

                    <img src={url} alt={`Preview ${idx}`} className="w-full h-full object-cover" />

                    <button

                      type="button"

                      onClick={() => handleRemoveSelectedFile(idx)}

                      className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-black cursor-pointer"

                      title="Remove image"

                    >

                      <X size={14} />

                    </button>

                  </div>

                ))}

              </div>



              <div className="flex gap-2">

                <button

                  type="button"

                  onClick={() => fileInputRef.current?.click()}

                  className="btn-touch-secondary flex-1 text-xs py-2.5 min-h-[42px] cursor-pointer"

                >

                  <Camera size={15} /> Add More Photos

                </button>

                <button

                  type="button"

                  onClick={() => {

                    filePreviews.forEach(url => URL.revokeObjectURL(url));
                    setPoints([]);
                    setSelectedFiles([]);

                    setFilePreviews([]);

                  }}

                  className="btn-touch-secondary text-xs py-2.5 px-3 min-h-[42px] text-stone-500 hover:text-rose-700 cursor-pointer"

                >

                  Clear All

                </button>

              </div>

            </div>

          )}

        </div>



        {user && selectedFiles.length>0 && selectedSectionId!=='general' && <div className="rounded-xl bg-emerald-50 p-4 space-y-3 text-sm">
          <strong>Sample across the section</strong>
          <p>During a season, fresh photos count across uploads until the picking cycle ends. Sample different plants and avoid overlapping photos. Location names are optional.</p>
          {selectedFiles.map((f,i)=><label key={i} className="block truncate">{i+1}. {f.name}
            <input maxLength={80} placeholder="Row or landmark (optional)" className="block w-full p-2 rounded-lg border" value={points[i]||''} onChange={e=>setPoints(selectedFiles.map((_,j)=>j===i?e.target.value:points[j]||''))}/></label>)}
        </div>}
        {/* Expandable Advanced Settings (Confidence Threshold) */}

        <div className="border-t border-stone-100 pt-3">

          <button

            type="button"

            onClick={() => setShowAdvanced(!showAdvanced)}

            className="flex items-center justify-between w-full text-xs font-semibold text-stone-600 hover:text-stone-900 py-1 cursor-pointer"

          >

            <span className="flex items-center gap-1.5">

              <Sliders size={14} /> Advanced Settings

            </span>

            {showAdvanced ? <ChevronUp size={16} /> : <ChevronDown size={16} />}

          </button>



          {showAdvanced && (

            <div className="mt-3 p-3.5 bg-stone-50 rounded-xl space-y-2 text-xs">

              <div className="flex justify-between items-center font-medium text-stone-700">

                <span>Detection Sensitivity</span>

                <div className="flex flex-wrap gap-2">{[25,45,60].map((v,i)=><button key={v} type="button" onClick={()=>setConfidence(v/100)} className="border rounded-lg bg-white p-1 text-xs">{['Sensitive','Balanced','Strict'][i]} {v}%</button>)}</div>
                <span className="font-mono font-bold text-estate-900">{Math.round(confidence * 100)}%</span>

              </div>

              <input

                type="range"

                min="0.10"

                max="0.80"

                step="0.05"

                value={confidence}

                onChange={(e) => setConfidence(parseFloat(e.target.value))}

                className="w-full accent-estate-800 cursor-pointer h-2 bg-stone-200 rounded-lg"

              />

              <p className="text-[11px] text-stone-500">

                Default: 25%. Lower values help detect cherries in heavy shade; higher values reduce uncertainty.

              </p>

            </div>

          )}

        </div>



        {/* Error message */}

        {errorMsg && (

          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2">

            <AlertCircle size={16} className="shrink-0" />

            <span>{errorMsg}</span>

          </div>

        )}



        {/* Analyze Button */}

        <button

          onClick={handleAnalyze}

          disabled={isAnalyzing || selectedFiles.length === 0}

          className="btn-touch-primary w-full text-base font-bold shadow-sm cursor-pointer"

        >

          {isAnalyzing ? (

            <span className="flex items-center gap-2">

              <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />

              Analyzing Cherries...

            </span>

          ) : (

            <span className="flex items-center gap-2">

              <ScanEye size={20} />

              Analyse Cherry Ripeness

            </span>

          )}

        </button>

      </div>



      {/* ================= 3. PREDICTION RESULTS ================= */}

      {activeDisplayItem ? (

        <div className="card-mobile p-4 sm:p-6 space-y-5 border-2 border-estate-200">

          {/* Result Header */}

          <div className="flex items-center justify-between pb-3 border-b border-stone-200">

            <div>

              <div className="flex items-center gap-2">

                <span className="badge-sage text-[11px]">

                  {activeDisplayItem.analysis_mode === 'whole_plant' ? '🌳 Whole Plant Analysis' : '🌿 Branch Analysis'}

                </span>

                {recommendations && (

                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${recommendations.urgencyBadge}`}>

                    {recommendations.urgencyLabel}

                  </span>

                )}

                <span className="text-xs font-mono text-stone-400">

                  {activeDisplayItem.inference_time_ms ? `${activeDisplayItem.inference_time_ms} ms` : ''}

                </span>

              </div>

              <h2 className="text-lg font-bold text-stone-900 mt-0.5">

                {activeDisplayItem.maturity_stage || 'Photo assessment'}

              </h2>

            </div>



            {activeDisplayItem.annotated_storage_path&&<button type="button" onClick={()=>showBoxes(!boxes)} className="btn-touch-secondary text-xs px-3 py-2">{boxes?'Show original':'Show detections'}</button>}
            <button

              onClick={() => setZoomModalOpen(true)}

              className="btn-touch-secondary py-2 px-3 text-xs flex items-center gap-1.5 cursor-pointer"

              title="Open full image"

            >

              <ZoomIn size={15} /> Zoom Photo

            </button>

          </div>



          {boxes && !!activeDisplayItem.detections?.length && (
            <div className="flex flex-wrap gap-3 items-center text-xs">
              <label>Show boxes for <select className="rounded-lg border p-2" value={fruitClass} onChange={e=>setFruitClass(e.target.value)}>
                <option value="all">All detections</option>
                {['Brown','Green','Uncertain','Red','Yellow'].map((x,i)=><option value={i} key={x}>{x}</option>)}
              </select></label>
              <label><input type="checkbox" checked={labels} onChange={e=>showLabels(e.target.checked)}/> Show confidence labels</label>
              <span>Display only. Counts stay unchanged.</span>
            </div>
          )}
          <div onClick={() => setZoomModalOpen(true)}
            className="relative text-center rounded-2xl overflow-hidden bg-stone-950 border border-stone-200 cursor-pointer group shadow-inner">
            <div className="relative inline-block align-middle max-w-full">
              <img src={`/${activeDisplayItem.storage_path}`} alt="Coffee plant" className="max-w-full w-auto h-auto max-h-[550px]" />
              {boxes && activeDisplayItem.detections?.map((d,i)=>{
                if(fruitClass!=='all' && Number(fruitClass)!==d.class_id)return null
                const [x,y,w,h]=d.bbox
                const color=['#cb8b55','#75eb84','#38d9ff','#ff4959','#ffdc43'][d.class_id]
                const text=['Brown','Green','Unsure','Red','Yellow'][d.class_id]+' '+Math.round(d.confidence*100)+'%'
                return <span key={i} title={text} className="absolute border text-left hover:z-20 hover:border-2"
                  style={{borderColor:color,left:(x-w/2)*100+'%',top:(y-h/2)*100+'%',width:w*100+'%',height:h*100+'%'}}>
                  {labels&&<span className="absolute top-0 left-0 text-[10px] text-black whitespace-nowrap px-1" style={{backgroundColor:color}}>{text}</span>}
                </span>
              })}
            </div>
            <div className="absolute bottom-2.5 right-2.5 bg-black/75 backdrop-blur-md text-white text-[11px] px-2.5 py-1 rounded-lg font-mono flex items-center gap-1.5">

              <ZoomIn size={12} /> {activeDisplayItem.analysis_mode === 'whole_plant' ? 'Clean View (Boxes Suppressed) • Tap to zoom' : 'Tap to zoom'}

            </div>

          </div>



          {/* Conditional Display: Whole-Plant View vs Branch-Level View */}

          {activeDisplayItem.analysis_mode === 'whole_plant' ? (

            /* ================= WHOLE-PLANT VIEW ================= */

            <div className="space-y-4">

              {/* Plant Ripeness Index Gauge */}

              <div className="p-4 bg-white border border-stone-200 rounded-2xl shadow-xs space-y-3">

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">

                  <div>

                    <span className="text-[11px] font-bold text-stone-500 uppercase tracking-wider block">

                      Whole-Plant Ripeness Index

                    </span>

                    <div className="text-3xl font-extrabold text-estate-950 mt-0.5">

                      {activeDisplayItem.plant_ripeness_score ?? recommendations?.ripenessScore ?? 0}

                      <span className="text-base font-normal text-stone-400">/100</span>

                    </div>

                  </div>

                  <div className="sm:text-right">

                    {recommendations && (

                      <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${recommendations.urgencyBadge}`}>

                        {recommendations.urgencyLabel}

                      </span>

                    )}

                    <span className="text-[11px] text-stone-500 block mt-1">

                      {activeDisplayItem.quality_assessment || 'Canopy Sampling Active'}

                    </span>

                  </div>

                </div>



                {/* Ripeness Progress Bar */}

                <div className="space-y-1.5">

                  <div className="w-full h-4 bg-stone-100 rounded-full overflow-hidden flex shadow-inner">

                    {activeDisplayItem.red_pct > 0 && (

                      <div style={{ width: `${activeDisplayItem.red_pct}%` }} className="bg-rose-500 h-full" title={`Red fruit: ${activeDisplayItem.red_pct}%`} />

                    )}

                    {activeDisplayItem.yellow_pct > 0 && (

                      <div style={{ width: `${activeDisplayItem.yellow_pct}%` }} className="bg-amber-400 h-full" title={`Yellow fruit: ${activeDisplayItem.yellow_pct}%`} />

                    )}

                    {activeDisplayItem.green_pct > 0 && (

                      <div style={{ width: `${activeDisplayItem.green_pct}%` }} className="bg-emerald-500 h-full" title={`Unripe (Green): ${activeDisplayItem.green_pct}%`} />

                    )}

                    {activeDisplayItem.dark_brown_pct > 0 && (

                      <div style={{ width: `${activeDisplayItem.dark_brown_pct}%` }} className="bg-amber-900 h-full" title={`Overripe (Dark Brown): ${activeDisplayItem.dark_brown_pct}%`} />

                    )}

                    {activeDisplayItem.low_visibility_pct > 0 && (

                      <div style={{ width: `${activeDisplayItem.low_visibility_pct}%` }} className="bg-sky-400 h-full" title={`Uncertain / Occluded: ${activeDisplayItem.low_visibility_pct}%`} />

                    )}

                  </div>

                  <div className="flex flex-wrap justify-between text-[11px] text-stone-600 font-medium pt-0.5 gap-2">

                    <span className="text-rose-700">● Red fruit: <strong>{activeDisplayItem.evaluable_red_pct ?? activeDisplayItem.red_pct}%</strong></span>

                    <span className="text-amber-700">● Semi (Yellow): <strong>{activeDisplayItem.evaluable_yellow_pct ?? activeDisplayItem.yellow_pct}%</strong></span>

                    <span className="text-emerald-700">● Unripe (Green): <strong>{activeDisplayItem.evaluable_green_pct ?? activeDisplayItem.green_pct}%</strong></span>

                    <span className="text-amber-900">● Overripe (Brown): <strong>{activeDisplayItem.evaluable_dark_brown_pct ?? activeDisplayItem.dark_brown_pct}%</strong></span>

                  </div>

                </div>



                {/* Sampling Metrics Grid */}

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-stone-100 text-center text-xs">

                  <div className="p-2.5 bg-stone-50 rounded-xl">

                    <span className="text-[10px] text-stone-500 block uppercase font-bold">Total Clusters Detected</span>

                    <span className="text-base font-bold text-stone-900 mt-0.5 block">{activeDisplayItem.total_cherries}</span>

                  </div>

                  <div className="p-2.5 bg-stone-50 rounded-xl">

                    <span className="text-[10px] text-stone-500 block uppercase font-bold">Discernible Fruit</span>

                    <span className="text-base font-bold text-emerald-800 mt-0.5 block">{activeDisplayItem.evaluable_cherries ?? activeDisplayItem.total_cherries}</span>

                  </div>

                  <div className="p-2.5 bg-stone-50 rounded-xl">

                    <span className="text-[10px] text-stone-500 block uppercase font-bold">Uncertain / Shaded</span>

                    <span className="text-base font-bold text-sky-800 mt-0.5 block">{activeDisplayItem.low_visibility_count}</span>

                  </div>

                  <div className="p-2.5 bg-stone-50 rounded-xl">

                    <span className="text-[10px] text-stone-500 block uppercase font-bold">Tiled Patches</span>

                    <span className="text-base font-bold text-stone-900 mt-0.5 block">{activeDisplayItem.tiles_processed || 1} tiles</span>

                  </div>

                </div>

              </div>

            </div>

          ) : (

            /* ================= BRANCH-LEVEL VIEW (EXISTING) ================= */

            <>

              {/* Ripeness Distribution Progress Bar */}

              <div className="space-y-1.5">

                <div className="flex justify-between items-center text-xs">

                  <span className="font-bold text-stone-700 uppercase tracking-wider text-[11px]">Ripeness Distribution</span>

                  {recommendations && (

                    <span className="text-stone-600 font-semibold text-[11px]">

                      Maturity Index: <strong className="text-estate-900">{recommendations.ripenessScore}/100</strong>

                    </span>

                  )}

                </div>

                <div className="w-full h-3.5 bg-stone-100 rounded-full overflow-hidden flex shadow-inner">

                  {activeDisplayItem.red_pct > 0 && (

                    <div style={{ width: `${activeDisplayItem.red_pct}%` }} className="bg-rose-500 h-full" title={`Red (Ripe): ${activeDisplayItem.red_pct}%`} />

                  )}

                  {activeDisplayItem.yellow_pct > 0 && (

                    <div style={{ width: `${activeDisplayItem.yellow_pct}%` }} className="bg-amber-400 h-full" title={`Yellow (Semi-ripe): ${activeDisplayItem.yellow_pct}%`} />

                  )}

                  {activeDisplayItem.green_pct > 0 && (

                    <div style={{ width: `${activeDisplayItem.green_pct}%` }} className="bg-emerald-500 h-full" title={`Green (Unripe): ${activeDisplayItem.green_pct}%`} />

                  )}

                  {activeDisplayItem.dark_brown_pct > 0 && (

                    <div style={{ width: `${activeDisplayItem.dark_brown_pct}%` }} className="bg-amber-900 h-full" title={`Dark Brown (Overripe): ${activeDisplayItem.dark_brown_pct}%`} />

                  )}

                  {activeDisplayItem.low_visibility_pct > 0 && (

                    <div style={{ width: `${activeDisplayItem.low_visibility_pct}%` }} className="bg-sky-400 h-full" title={`Uncertain / Occluded: ${activeDisplayItem.low_visibility_pct}%`} />

                  )}

                </div>

              </div>



              {/* Class-wise Count Cards with Friendly Labels */}

              <div>

                <div className="text-xs font-bold text-stone-700 uppercase tracking-wider mb-2">

                  Detected Cherries ({activeDisplayItem.total_cherries} total)

                </div>



                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">

                  {/* Red (Ripe) */}

                  <div className="p-3 bg-rose-50/80 border border-rose-200 rounded-xl">

                    <span className="text-[10px] font-bold text-rose-800 uppercase block">Red (Ripe)</span>

                    <div className="text-xl font-bold text-rose-700 mt-0.5">{activeDisplayItem.red_count}</div>

                    <span className="text-xs text-rose-600 font-semibold">{activeDisplayItem.red_pct}%</span>

                  </div>



                  {/* Yellow (Turning) */}

                  <div className="p-3 bg-amber-50/80 border border-amber-200 rounded-xl">

                    <span className="text-[10px] font-bold text-amber-800 uppercase block">Yellow (Semi)</span>

                    <div className="text-xl font-bold text-amber-700 mt-0.5">{activeDisplayItem.yellow_count}</div>

                    <span className="text-xs text-amber-600 font-semibold">{activeDisplayItem.yellow_pct}%</span>

                  </div>



                  {/* Green (Unripe) */}

                  <div className="p-3 bg-emerald-50/80 border border-emerald-200 rounded-xl">

                    <span className="text-[10px] font-bold text-emerald-800 uppercase block">Green (Unripe)</span>

                    <div className="text-xl font-bold text-emerald-700 mt-0.5">{activeDisplayItem.green_count}</div>

                    <span className="text-xs text-emerald-600 font-semibold">{activeDisplayItem.green_pct}%</span>

                  </div>



                  {/* Dark Brown */}

                  <div className="p-3 bg-stone-100 border border-stone-200 rounded-xl">

                    <span className="text-[10px] font-bold text-stone-700 uppercase block">Dark Brown</span>

                    <div className="text-xl font-bold text-stone-800 mt-0.5">{activeDisplayItem.dark_brown_count}</div>

                    <span className="text-xs text-stone-600 font-semibold">{activeDisplayItem.dark_brown_pct}%</span>

                  </div>



                  {/* Uncertain / Low Visibility */}

                  <div className="p-3 bg-sky-50 border border-sky-200 rounded-xl col-span-2 sm:col-span-1">

                    <span className="text-[10px] font-bold text-sky-800 uppercase block">Uncertain</span>

                    <div className="text-xl font-bold text-sky-700 mt-0.5">{activeDisplayItem.low_visibility_count}</div>

                    <span className="text-xs text-sky-600 font-semibold">{activeDisplayItem.low_visibility_pct}%</span>

                  </div>

                </div>

              </div>



              {/* Evaluable Ripeness Summary */}

              {activeDisplayItem.evaluable_cherries !== undefined && activeDisplayItem.evaluable_cherries !== null && (

                <div className="p-3.5 bg-estate-50/80 border border-estate-200 rounded-xl text-xs space-y-1.5">

                  <div className="flex items-center justify-between text-[11px] font-semibold text-estate-950">

                    <span>Evaluable Base ({activeDisplayItem.evaluable_cherries} discernible cherries)</span>

                    <span className="text-sky-700 font-medium">Uncertain / Shaded: {activeDisplayItem.low_visibility_count}</span>

                  </div>

                  <div className="flex items-center gap-3 text-stone-700 flex-wrap text-[11px]">

                    <span className="text-rose-700 font-semibold">Red: {activeDisplayItem.evaluable_red_pct ?? activeDisplayItem.red_pct}%</span>

                    <span className="text-amber-700 font-semibold">Semi Yellow: {activeDisplayItem.evaluable_yellow_pct ?? activeDisplayItem.yellow_pct}%</span>

                    <span className="text-emerald-700 font-semibold">Unripe Green: {activeDisplayItem.evaluable_green_pct ?? activeDisplayItem.green_pct}%</span>

                    <span className="text-stone-700 font-semibold">Overripe Brown: {activeDisplayItem.evaluable_dark_brown_pct ?? activeDisplayItem.dark_brown_pct}%</span>

                  </div>

                </div>

              )}

            </>

          )}



          {/* Actionable Harvest Recommendations Grid */}

          {recommendations && (

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">

              <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 space-y-1">

                <div className="text-stone-500 flex items-center gap-1.5 font-medium text-[11px]">

                  <Calendar size={13} className="text-estate-700" />

                  Current section status

                </div>

                <div className="font-bold text-stone-900 leading-snug">

                  {recommendations.harvestWindow}

                </div>

              </div>



              <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 space-y-1">

                <div className="text-stone-500 flex items-center gap-1.5 font-medium text-[11px]">

                  <ClipboardList size={13} className="text-estate-700" />

                  Recommended Method

                </div>

                <div className="font-bold text-stone-900 leading-snug">

                  {recommendations.harvestMethod}

                </div>

              </div>



              <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 space-y-1">

                <div className="text-stone-500 flex items-center gap-1.5 font-medium text-[11px]">

                  <Droplets size={13} className="text-estate-700" />

                  Processing check

                </div>

                <div className="font-bold text-stone-900 leading-snug">

                  {recommendations.processingRoute}

                </div>

              </div>

            </div>

          )}



          {/* Practical Agronomic Guidance & Field Next Steps */}

          <div className="p-4 bg-stone-50 border border-stone-200 rounded-2xl text-xs space-y-3">

            <div className="font-bold text-stone-900 flex items-center gap-1.5">

              <CheckCircle2 size={16} className="text-estate-800" />

              Maturity Interpretation & Picking Advice:

            </div>

            <p className="text-stone-700 leading-relaxed whitespace-pre-line text-xs sm:text-sm">

              {activeDisplayItem.maturity_notes ||

                'Coffee cherries evaluated according to standard harvest guidelines.'}

            </p>



            {/* Field Action Checklist */}

            {recommendations && recommendations.actionableSteps.length > 0 && (

              <div className="border-t border-stone-200 pt-3 space-y-2">

                <span className="font-bold text-stone-800 text-[11px] uppercase tracking-wider block">

                  Recommended Action Steps:

                </span>

                <ul className="space-y-1.5 text-stone-700">

                  {recommendations.actionableSteps.map((step, idx) => (

                    <li key={idx} className="flex items-start gap-2 text-xs">

                      <span className="text-emerald-700 font-bold shrink-0 mt-0.5">•</span>

                      <span>{step}</span>

                    </li>

                  ))}

                </ul>

              </div>

            )}



            <div className="text-[11px] text-stone-500 border-t border-stone-200/80 pt-2 flex items-start gap-1.5">

              <Info size={13} className="shrink-0 text-stone-400 mt-0.5" />

              <span>

                <strong>Field Note & Advisory:</strong> Target harvest windows and plucking recommendations are ripeness-based estimates derived from visual surface photography. Microclimate, weather, rainfall, and elevation sensors are not yet integrated into timing calculations. Always verify physical clusters across terraces before mobilizing harvest labor.

              </span>

            </div>

          </div>

        </div>

      ) : (

        <div className="card-mobile p-8 text-center text-stone-400 flex flex-col items-center justify-center min-h-[220px]">

          <ScanEye size={40} className="text-stone-300 mb-2" />

          <h3 className="text-base font-semibold text-stone-700">No Image Selected</h3>

          <p className="text-xs text-stone-500 max-w-sm mt-1">

            {user && analysisMode === 'whole_plant'

              ? 'Take or upload a whole coffee bush photo to evaluate entire canopy ripeness and calculate whole-plant maturity.'

              : 'Take or upload a coffee branch photo above to view bounding box detections, maturity distribution, and harvesting recommendations.'}

          </p>

        </div>

      )}



      {/* ================= 4. ANALYSIS HISTORY (max 5) ================= */}

      <div>

        <div className="flex items-center justify-between mb-3">

          <h2 className="text-sm font-bold text-stone-900 uppercase tracking-wider">

            Recent Analyses {user && history.length > 0 ? `(${history.length})` : ''}

          </h2>

          <span className="text-xs text-stone-500">

            {user ? 'Tap to review past photo' : 'Login to view history'}

          </span>

        </div>



        {!user ? (

          <div className="card-mobile p-6 text-center flex flex-col items-center justify-center border border-dashed border-stone-300 bg-stone-50/60">

            <div className="w-10 h-10 rounded-xl bg-estate-100 text-estate-900 flex items-center justify-center mb-2.5">

              <LogIn size={20} />

            </div>

            <p className="text-sm text-stone-800 font-bold">Analysis History</p>

            <p className="text-xs text-stone-600 mt-1 max-w-md leading-relaxed">

              Login to automatically store and track your scan history in the database across sessions.

            </p>

          </div>

        ) : history.length > 0 ? (

          <div className="space-y-2.5">

            {history.map((item) => (

              <div

                key={item.id}

                onClick={() => setSelectedHistoryItem(item)}

                className={`card-mobile p-3 flex items-center justify-between gap-3 cursor-pointer transition-all ${

                  selectedHistoryItem?.id === item.id ? 'border-estate-800 bg-estate-50/30' : 'hover:border-stone-300'

                }`}

              >

                <div className="flex items-center gap-3 min-w-0">

                  <div className="w-14 h-14 rounded-xl bg-stone-100 overflow-hidden shrink-0 border border-stone-200">

                    <img

                      src={`/${item.annotated_storage_path || item.storage_path}`}

                      alt="Thumbnail"

                      className="w-full h-full object-cover"

                    />

                  </div>

                  <div className="min-w-0">

                    <div className="text-xs font-bold text-stone-900 truncate">

                      {item.original_filename}

                    </div>

                    <div className="text-[11px] text-stone-500 flex items-center gap-1.5 mt-0.5">

                      <span className="text-[10px] px-1.5 py-0.5 rounded-md font-medium bg-stone-100 text-stone-700 border border-stone-200 shrink-0">

                        {item.analysis_mode === 'whole_plant' ? '🌳 Plant' : '🌿 Branch'}

                      </span>

                      <span>{item.total_cherries} cherries</span>

                      <span className="text-stone-300">•</span>

                      <span className="text-rose-700 font-semibold">{item.red_pct}% Red</span>

                    </div>

                    <div className="text-[10px] text-stone-400 flex items-center gap-1 mt-0.5">

                      <Clock size={10} />

                      {new Date(item.analyzed_at).toLocaleString('en-IN', {

                        day: 'numeric',

                        month: 'short',

                        hour: '2-digit',

                        minute: '2-digit',

                      })}

                    </div>

                  </div>

                </div>



                <div className="flex items-center gap-2 shrink-0">

                  <span className="badge-sage text-[10px]">

                    {item.maturity_stage}

                  </span>

                  <button

                    type="button"

                    onClick={(e) => {

                      e.stopPropagation();

                      handleDeleteHistory(item.id);

                    }}

                    className="p-1.5 text-stone-400 hover:text-rose-600 rounded-lg cursor-pointer"

                    title="Delete record"

                  >

                    <Trash2 size={15} />

                  </button>

                </div>

              </div>

            ))}

          </div>

        ) : (

          <div className="card-mobile p-8 text-center flex flex-col items-center justify-center">

            <ScanEye size={32} className="text-stone-200 mb-2" />

            <p className="text-sm text-stone-500 font-medium">No saved analyses yet</p>

            <p className="text-xs text-stone-400 mt-1">Upload a photo above to run your first saved scan.</p>

          </div>

        )}

      </div>



      {/* ================= FULL IMAGE ZOOM MODAL ================= */}

      {zoomModalOpen && activeDisplayItem && (

        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex flex-col justify-between p-4">

          <div className="flex items-center justify-between text-white pb-2">

            <div>

              <div className="font-bold text-sm">{activeDisplayItem.original_filename}</div>

              <div className="text-xs text-stone-400">{activeDisplayItem.total_cherries} cherries detected</div>

            </div>

            <button

              onClick={() => setZoomModalOpen(false)}

              className="w-9 h-9 rounded-full bg-white/20 text-white flex items-center justify-center hover:bg-white/30 cursor-pointer"

            >

              <X size={18} />

            </button>

          </div>



          <div className="flex-1 flex items-center justify-center overflow-auto p-2">

            <img

              src={`/${(boxes && activeDisplayItem.annotated_storage_path) || activeDisplayItem.storage_path}`}

              alt="Zoomed Prediction"

              className="max-w-full max-h-[85vh] object-contain rounded-xl"

            />

          </div>



          <div className="text-center text-xs text-stone-400 pt-2">

            Pinch or zoom on touchscreen to inspect individual cherry clusters

          </div>

        </div>

      )}

    </div>

  );

};
