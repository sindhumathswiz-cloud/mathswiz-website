'use client';

import React, { useState, useEffect } from 'react';
import { Calendar, Clock, Video, Link as LinkIcon, RefreshCw, Plus, Users, Trash2, ExternalLink, CalendarDays, Loader2, ChevronLeft, ChevronRight, Play, Settings, X, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { signIn, useSession } from 'next-auth/react';

interface LiveClass {
    id: string;
    title: string;
    startTime: string;
    endTime: string;
    meetingUrl: string;
    recordingUrl?: string;
    batchId: string;
    batch?: { name: string };
}

// teacherId: one teacher's classes. Leave it empty on the admin dashboard to see every batch.
export const LiveClassCalendar = ({ teacherId = '', batches = [] }: { teacherId?: string, batches?: any[] }) => {
    const { data: session, status: sessionStatus } = useSession();
    const microsoftConnected = !!session?.accessToken;
    const [classes, setClasses] = useState<LiveClass[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSyncing, setIsSyncing] = useState(false);
    const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
    const [isScheduling, setIsScheduling] = useState(false);
    const [currentDate, setCurrentDate] = useState(new Date());
    const [selectedClass, setSelectedClass] = useState<LiveClass | null>(null);
    const [isEditMode, setIsEditMode] = useState(false);
    
    const [scheduleForm, setScheduleForm] = useState({ 
        id: '', // For editing
        batchId: '', title: '', date: new Date().toISOString().split('T')[0], 
        startTimeStr: '10:00', endTimeStr: '11:00' 
    });
    const [isDeleting, setIsDeleting] = useState(false);

    useEffect(() => {
        fetchClasses();
    }, []);

    const fetchClasses = async () => {
        setIsLoading(true);
        try {
            const res = await fetch(teacherId ? `/api/teacher/live-classes?teacherId=${encodeURIComponent(teacherId)}` : '/api/teacher/live-classes');
            if (!res.ok) throw new Error('Failed to fetch live classes');
            const data = await res.json();
            setClasses(data.liveClasses || []);
        } catch (error) {
            console.error(error);
            toast.error('Could not load live classes');
        } finally {
            setIsLoading(false);
        }
    };

    const handleSync = async () => {
        setIsSyncing(true);
        const toastId = toast.loading('Discovery Mode: Searching for recordings & updates...');
        try {
            const res = await fetch('/api/admin/teams/sync', { 
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ autoDiscovery: true })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Sync failed');
            
            toast.success(data.message || 'Discovery complete! Recordings and classes updated.', { id: toastId });
            fetchClasses();
        } catch (error: any) {
            toast.error(error.message || 'Sync failed. Ensure Azure AD permissions are granted.', { id: toastId });
        } finally {
            setIsSyncing(false);
        }
    };

    const handleScheduleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsScheduling(true);
        const { id, batchId, title, date, startTimeStr, endTimeStr } = scheduleForm;
        
        const startDateTime = new Date(`${date}T${startTimeStr}:00`);
        const endDateTime = new Date(`${date}T${endTimeStr}:00`);

        try {
            const res = await fetch('/api/admin/teams/schedule', {
                method: isEditMode ? 'PATCH' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: isEditMode ? id : undefined,
                    batchId,
                    title,
                    start: startDateTime.toISOString(),
                    end: endDateTime.toISOString()
                })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Action failed');
            
            toast.success(isEditMode ? "Class updated successfully!" : "Live class scheduled successfully!");
            setIsScheduleModalOpen(false);
            resetForm();
            fetchClasses();
        } catch (error: any) {
            toast.error(error.message);
        } finally {
            setIsScheduling(false);
        }
    };

    const openEditModal = (cls: LiveClass) => {
        const start = new Date(cls.startTime);
        const end = new Date(cls.endTime);
        
        setScheduleForm({
            id: cls.id,
            batchId: cls.batchId,
            title: cls.title,
            date: start.toISOString().split('T')[0],
            startTimeStr: start.toTimeString().substring(0, 5),
            endTimeStr: end.toTimeString().substring(0, 5)
        });
        setIsEditMode(true);
        setIsScheduleModalOpen(true);
        setSelectedClass(null);
    };

    const handleDelete = async (classId: string) => {
        if (!confirm("Are you sure you want to permanently delete this session? It will be removed from your Microsoft Calendar and student dashboards.")) return;
        
        setIsDeleting(true);
        try {
            const res = await fetch(`/api/admin/teams/schedule?id=${classId}`, {
                method: 'DELETE'
            });
            if (!res.ok) throw new Error('Failed to delete class');
            
            toast.success("Meeting deleted successfully");
            setSelectedClass(null);
            fetchClasses();
        } catch (error: any) {
            toast.error(error.message);
        } finally {
            setIsDeleting(false);
        }
    };

    const resetForm = () => {
        setScheduleForm({ id: '', batchId: '', title: '', date: new Date().toISOString().split('T')[0], startTimeStr: '10:00', endTimeStr: '11:00' });
        setIsEditMode(false);
    };

    const formatTime = (dateStr: string) => {
        return new Intl.DateTimeFormat('en-IN', { 
            hour: '2-digit', 
            minute: '2-digit',
            hour12: true 
        }).format(new Date(dateStr));
    };

    const daysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();
    const firstDayOfMonth = (year: number, month: number) => new Date(year, month, 1).getDay();

    const renderCalendar = () => {
        const year = currentDate.getFullYear();
        const month = currentDate.getMonth();
        const totalDays = daysInMonth(year, month);
        const startDay = firstDayOfMonth(year, month);
        const calendarDays = [];

        for (let i = 0; i < startDay; i++) calendarDays.push(null);
        for (let i = 1; i <= totalDays; i++) calendarDays.push(i);

        return (
            <div className="grid grid-cols-7 gap-px bg-gray-100 border border-gray-200 rounded-3xl overflow-hidden shadow-inner dark:bg-white/5 dark:border-white/10">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
                    <div key={d} className="bg-gray-50 py-3 text-center text-xs font-black text-gray-400 dark:text-slate-500 dark:bg-surface-muted">{d}</div>
                ))}
                {calendarDays.map((day, idx) => {
                    if (!day) return <div key={`empty-${idx}`} className="bg-white/50 h-32 md:h-44 dark:bg-surface" />;
                    
                    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                    const dayClasses = classes.filter(c => c.startTime.startsWith(dateStr));
                    const isToday = new Date().toISOString().split('T')[0] === dateStr;

                    return (
                        <div 
                            key={day} 
                            onClick={() => {
                                setScheduleForm({ ...scheduleForm, date: dateStr, id: '' });
                                setIsEditMode(false);
                                setIsScheduleModalOpen(true);
                            }}
                            className={`bg-white dark:bg-surface h-32 md:h-44 p-3 transition hover:bg-gray-50 dark:hover:bg-white/5 cursor-pointer group relative ${isToday ? 'bg-indigo-50/10 dark:bg-brand/10' : ''}`}
                        >
                            <span className={`text-sm font-black ${isToday ? 'text-indigo-600 dark:text-brand' : 'text-gray-400 dark:text-slate-500'}`}>{day}</span>
                            <div className="mt-2 space-y-1">
                                {dayClasses.map(c => {
                                    const isStartingSoon = new Date(c.startTime) > new Date() && new Date(c.startTime).getTime() - new Date().getTime() < 1800000;
                                    const isLive = new Date() >= new Date(c.startTime) && new Date() <= new Date(c.endTime);
                                    const isPast = new Date() > new Date(c.endTime);

                                    return (
                                        <div 
                                            key={c.id} 
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setSelectedClass(c);
                                            }}
                                            className={`text-xs font-bold px-1.5 py-1 rounded truncate flex items-center gap-1 transition-transform hover:scale-105 shadow-sm active:scale-95 motion-reduce:transition-none ${
                                                isLive ? 'bg-green-600 text-white animate-pulse motion-reduce:animate-none' :
                                                isStartingSoon ? 'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20' :
                                                isPast ? 'bg-gray-100 text-gray-500 opacity-70 dark:bg-white/5 dark:text-slate-500' :
                                                'bg-indigo-50 text-indigo-700 border border-indigo-100 dark:bg-brand/10 dark:text-brand dark:border-brand/20'
                                            }`}
                                        >
                                            {isLive && <div className="w-1.5 h-1.5 rounded-full bg-white shrink-0" />}
                                            {c.recordingUrl && <Play className="w-2 h-2 shrink-0 text-purple-600" />}
                                            {formatTime(c.startTime)} - {c.title}
                                        </div>
                                    );
                                })}
                            </div>
                            <div className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition">
                                <Plus className="w-4 h-4 text-indigo-300" />
                            </div>
                        </div>
                    );
                })}
            </div>
        );
    };

    return (
        <div className="space-y-6">
            {sessionStatus === 'authenticated' && !microsoftConnected && (
                <div role="status" className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-100">
                    <div>
                        <p className="font-bold">{session?.microsoftTokenError ? 'Your Microsoft connection has expired' : 'Microsoft Teams is not connected'}</p>
                        <p className="text-sm mt-1">Sign in with your Microsoft account to import students and batches from Teams, see class recordings and schedule classes. Classes already imported still show below.</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => signIn('azure-ad', { callbackUrl: window.location.href })}
                        className="shrink-0 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 active:opacity-80"
                    >
                        Connect Microsoft Teams
                    </button>
                </div>
            )}
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-sm relative overflow-hidden dark:bg-surface dark:border-white/10">
                <div className="absolute top-0 left-0 w-1 h-full bg-indigo-600" />
                <div>
                    <h2 className="font-display text-2xl font-black text-gray-900 flex items-center gap-3 dark:text-white">
                        <CalendarDays className="w-8 h-8 text-indigo-600 dark:text-brand" />
                        Live Classes Command Center
                    </h2>
                    <p className="text-gray-500 font-medium mt-1 dark:text-slate-400">Manage schedules, start live sessions, and access recordings.</p>
                </div>
                <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
                    <div className="flex bg-gray-100 p-1.5 rounded-2xl dark:bg-white/5">
                        <button 
                            onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1))}
                            className="p-2 hover:bg-white rounded-xl transition shadow-sm text-gray-600 dark:text-slate-400 hover:dark:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80"
                        >
                            <ChevronLeft className="w-5 h-5" />
                        </button>
                        <div className="px-6 py-2 text-sm font-black text-gray-900 min-w-[180px] text-center tracking-tighter dark:text-white">
                            {currentDate.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
                        </div>
                        <button 
                            onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1))}
                            className="p-2 hover:bg-white rounded-xl transition shadow-sm text-gray-600 dark:text-slate-400 hover:dark:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80"
                        >
                            <ChevronRight className="w-5 h-5" />
                        </button>
                    </div>
                    <button 
                        onClick={handleSync}
                        disabled={isSyncing}
                        className="flex-1 lg:flex-none flex items-center justify-center gap-2 bg-indigo-50 text-indigo-700 px-6 py-3 rounded-2xl font-black hover:bg-indigo-100 transition disabled:opacity-50 text-sm dark:text-brand dark:bg-brand/10 hover:dark:bg-brand/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80"
                    >
                        <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin motion-reduce:animate-none' : ''}`} />
                        {isSyncing ? 'Discovering...' : 'Sync & Discover Recordings'}
                    </button>
                </div>
            </div>

            {isLoading ? (
                <div className="bg-white rounded-[2.5rem] border border-gray-100 p-20 flex flex-col items-center justify-center gap-5 shadow-sm min-h-[600px] dark:bg-surface dark:border-white/10">
                    <div className="relative">
                        <div className="w-20 h-20 border-4 border-indigo-50 border-t-indigo-600 rounded-full animate-spin motion-reduce:animate-none" />
                        <Video className="w-8 h-8 text-indigo-600 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 dark:text-brand" />
                    </div>
                    <div className="text-center">
                        <p className="text-gray-900 font-black text-xl dark:text-white">Loading Universe...</p>
                        <p className="text-gray-400 font-bold dark:text-slate-500">Synchronizing your live classes</p>
                    </div>
                </div>
            ) : (
                <div className="bg-white rounded-[2.5rem] border border-gray-100 p-4 lg:p-8 shadow-sm dark:bg-surface dark:border-white/10">
                    {renderCalendar()}
                </div>
            )}

            {/* Class Detail Popover/Modal */}
            <AnimatePresence>
                {selectedClass && (
                    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[110] flex items-center justify-center p-4">
                        <motion.div 
                            initial={{ opacity: 0, scale: 0.9, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.9, y: 20 }}
                            className="bg-white rounded-[2.5rem] w-full max-w-lg shadow-[var(--shadow-card)] border border-gray-100 overflow-hidden dark:bg-surface dark:border-white/10"
                        >
                            <div className="p-8 pb-0 flex justify-between items-start">
                                <div className="space-y-1">
                                    <h3 className="font-display text-3xl font-black text-gray-900 leading-tight dark:text-white">{selectedClass.title}</h3>
                                    <p className="text-gray-500 font-bold flex items-center gap-2 dark:text-slate-400">
                                        <Users className="w-4 h-4" /> {selectedClass.batch?.name || "Unassigned Batch"}
                                    </p>
                                </div>
                                <button onClick={() => setSelectedClass(null)} className="p-3 bg-gray-50 text-gray-400 hover:text-gray-900 rounded-2xl transition dark:text-slate-500 dark:bg-surface-muted hover:dark:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80">
                                    <X className="w-6 h-6" />
                                </button>
                            </div>

                            <div className="p-8 space-y-8">
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="bg-gray-50 p-6 rounded-[2rem] dark:bg-surface-muted">
                                        <Clock className="w-6 h-6 text-indigo-600 mb-3 dark:text-brand" />
                                        <p className="text-xs font-black text-gray-400 dark:text-slate-500">Start Time</p>
                                        <p className="text-lg font-black text-gray-900 dark:text-white">{formatTime(selectedClass.startTime)}</p>
                                    </div>
                                    <div className="bg-gray-50 p-6 rounded-[2rem] dark:bg-surface-muted">
                                        <Calendar className="w-6 h-6 text-indigo-600 mb-3 dark:text-brand" />
                                        <p className="text-xs font-black text-gray-400 dark:text-slate-500">End Time</p>
                                        <p className="text-lg font-black text-gray-900 dark:text-white">{formatTime(selectedClass.endTime)}</p>
                                    </div>
                                </div>

                                <div className="flex flex-col gap-3">
                                    {new Date() <= new Date(selectedClass.endTime) && (
                                        <a 
                                            href={selectedClass.meetingUrl} target="_blank" rel="noopener noreferrer"
                                            className="flex items-center justify-center gap-3 py-5 bg-green-600 hover:bg-green-700 text-white font-black rounded-[2rem] shadow-xl transition text-lg group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80"
                                        >
                                            <Video className="w-6 h-6 group-hover:scale-110 transition motion-reduce:transition-none" />
                                            {new Date() >= new Date(selectedClass.startTime) ? "Join Meeting Now" : "Start Meeting Environment"}
                                        </a>
                                    )}

                                    {selectedClass.recordingUrl && (
                                        <a 
                                            href={selectedClass.recordingUrl} target="_blank" rel="noopener noreferrer"
                                            className="flex items-center justify-center gap-3 py-5 bg-purple-600 hover:bg-purple-700 text-white font-black rounded-[2rem] shadow-xl transition text-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80"
                                        >
                                            <Play className="w-6 h-6" />
                                            Watch Session Recording
                                        </a>
                                    )}
                                    
                                    <div className="flex gap-3">
                                        <button 
                                            onClick={() => openEditModal(selectedClass)}
                                            className="flex-1 flex items-center justify-center gap-2 py-4 bg-indigo-50 text-indigo-700 font-black rounded-[1.5rem] hover:bg-indigo-100 transition-colors dark:text-brand dark:bg-brand/10 hover:dark:bg-brand/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80"
                                        >
                                            <Settings className="w-5 h-5" />
                                            Edit Details
                                        </button>
                                        <button 
                                            disabled={isDeleting}
                                            className="px-6 py-4 bg-rose-50 text-rose-600 font-black rounded-[1.5rem] hover:bg-rose-100 transition disabled:opacity-50 dark:text-rose-400 dark:bg-rose-500/10 hover:dark:bg-rose-500/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80"
                                            onClick={() => handleDelete(selectedClass.id)}
                                        >
                                            {isDeleting ? <Loader2 className="w-5 h-5 animate-spin motion-reduce:animate-none" /> : <Trash2 className="w-5 h-5" />}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Schedule / Edit Modal */}
            {isScheduleModalOpen && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[120] flex items-center justify-center p-4">
                    <motion.div 
                        initial={{ opacity: 0, scale: 0.9, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        className="bg-white rounded-[2.5rem] p-8 w-full max-w-md shadow-2xl border border-gray-100 relative overflow-hidden dark:bg-surface dark:border-white/10"
                    >
                        <div className="absolute top-0 left-0 w-full h-2 bg-indigo-600" />
                        
                        <div className="flex justify-between items-center mb-8">
                            <div className="bg-indigo-50 p-3 rounded-2xl dark:bg-brand/10">
                                {isEditMode ? <Settings className="w-6 h-6 text-indigo-600 dark:text-brand" /> : <Plus className="w-6 h-6 text-indigo-600 dark:text-brand" />}
                            </div>
                            <button onClick={() => setIsScheduleModalOpen(false)} className="p-2 text-gray-400 hover:text-rose-500 transition-colors dark:text-slate-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80">
                                <X className="w-6 h-6" />
                            </button>
                        </div>

                        <div className="mb-8">
                            <h3 className="font-display text-2xl font-black text-gray-900 tracking-tight dark:text-white">{isEditMode ? 'Update Session' : 'New Live Class'}</h3>
                            <p className="text-gray-500 font-medium dark:text-slate-400">For {new Date(scheduleForm.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                        </div>

                        <form onSubmit={handleScheduleSubmit} className="space-y-6">
                            <div className="space-y-2">
                                <label className="text-xs font-black text-gray-400 ml-1 dark:text-slate-500">Assigned Batch</label>
                                <select 
                                    required 
                                    disabled={isEditMode}
                                    value={scheduleForm.batchId} 
                                    onChange={e => setScheduleForm({ ...scheduleForm, batchId: e.target.value })} 
                                    className="w-full px-5 py-4 bg-gray-50 border-2 border-transparent focus:border-indigo-600 rounded-[1.5rem] outline-none font-bold transition appearance-none disabled:opacity-50 dark:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                                >
                                    <option value="" disabled>Choose a batch...</option>
                                    {batches.map(b => (
                                        <option key={b.id} value={b.id}>{b.course?.title || b.name}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-2">
                                <label className="text-xs font-black text-gray-400 ml-1 dark:text-slate-500">Class Topic / Subject</label>
                                <input 
                                    required type="text" 
                                    value={scheduleForm.title} 
                                    onChange={e => setScheduleForm({ ...scheduleForm, title: e.target.value })} 
                                    className="w-full px-5 py-4 bg-gray-50 border-2 border-transparent focus:border-indigo-600 rounded-[1.5rem] outline-none font-bold transition dark:bg-surface-muted" 
                                    placeholder="e.g. Calculus Integration Introduction" 
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="text-xs font-black text-gray-400 ml-1 dark:text-slate-500">Starts At</label>
                                    <input 
                                        required type="time" 
                                        value={scheduleForm.startTimeStr} 
                                        onChange={e => setScheduleForm({ ...scheduleForm, startTimeStr: e.target.value })} 
                                        className="w-full px-5 py-4 bg-gray-50 border-2 border-transparent focus:border-indigo-600 rounded-[1.5rem] outline-none font-bold transition dark:bg-surface-muted" 
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-black text-gray-400 ml-1 dark:text-slate-500">Ends At</label>
                                    <input 
                                        required type="time" 
                                        value={scheduleForm.endTimeStr} 
                                        onChange={e => setScheduleForm({ ...scheduleForm, endTimeStr: e.target.value })} 
                                        className="w-full px-5 py-4 bg-gray-50 border-2 border-transparent focus:border-indigo-600 rounded-[1.5rem] outline-none font-bold transition dark:bg-surface-muted" 
                                    />
                                </div>
                            </div>

                            <div className="pt-4 flex gap-3">
                                <button type="button" onClick={() => setIsScheduleModalOpen(false)} className="flex-1 py-4 text-sm text-gray-400 font-black hover:text-gray-900 transition-colors dark:text-slate-500 hover:dark:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80">Cancel</button>
                                <button type="submit" disabled={isScheduling} className="flex-[2] flex items-center justify-center gap-3 py-4 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-[1.5rem] shadow-xl transition disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80">
                                    {isScheduling ? <Loader2 className="w-5 h-5 animate-spin motion-reduce:animate-none" /> : <CheckCircle2 className="w-5 h-5" />}
                                    {isEditMode ? 'Save Changes' : 'Finalize Class'}
                                </button>
                            </div>
                        </form>
                    </motion.div>
                </div>
            )}
        </div>
    );
};
