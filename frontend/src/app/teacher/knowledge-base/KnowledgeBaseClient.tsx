'use client';

import React, { useState, useEffect } from 'react';
import { Folder, FileText, Globe, Youtube, Upload, Trash2, ChevronLeft, Sparkles, Loader2, X, FileCode, FileType, Pencil, Layers, Minus, Plus } from 'lucide-react';
import { toast } from 'react-hot-toast';
import Script from 'next/script';

interface KnowledgeFolder {
    id: string;
    topicName: string;
    _count?: { documents: number };
    documents?: KnowledgeDocument[];
    createdAt: string;
}

interface KnowledgeDocument {
    id: string;
    title: string;
    sourceType: string;
    isActive: boolean;
    createdAt: string;
}

export default function KnowledgeBasePage() {
    const [folders, setFolders] = useState<KnowledgeFolder[]>([]);
    const [activeFolder, setActiveFolder] = useState<KnowledgeFolder | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    // Upload State
    const [isUploading, setIsUploading] = useState(false);
    const [urlInput, setUrlInput] = useState('');
    const [youtubeInput, setYoutubeInput] = useState('');
    
    // Generation Modal State
    const [isGenModalOpen, setIsGenModalOpen] = useState(false);
    const [genConfig, setGenConfig] = useState({
        count: 5,
        types: ['SINGLE_CHOICE'],
        difficulties: ['MEDIUM']
    });
    const [isGenerating, setIsGenerating] = useState(false);
    const [isGeneratingFlashcards, setIsGeneratingFlashcards] = useState(false);

    useEffect(() => {
        fetchFolders();
    }, []);

    const fetchFolders = async () => {
        setIsLoading(true);
        try {
            const res = await fetch('/api/teacher/knowledge/folders');
            const data = await res.json();
            if (data.success) setFolders(data.folders);
        } catch (err) {
            toast.error("Failed to load folders");
        } finally {
            setIsLoading(false);
        }
    };

    const fetchFolderDetail = async (id: string) => {
        try {
            const res = await fetch(`/api/teacher/knowledge/folders/${id}`);
            const data = await res.json();
            if (data.success) setActiveFolder(data.folder);
        } catch (err) {
            toast.error("Failed to load folder details");
        }
    };

    const handleRenameFolder = async (folderId: string, oldName: string) => {
        const newName = prompt("Enter new topic name:", oldName);
        if (!newName || newName === oldName) return;
        
        try {
            const res = await fetch('/api/teacher/knowledge/folders', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ folderId, newTopicName: newName })
            });
            const data = await res.json();
            if (data.success) {
                setFolders(prev => prev.map(f => f.id === folderId ? { ...f, topicName: newName } : f));
                if (activeFolder?.id === folderId) setActiveFolder({ ...activeFolder, topicName: newName });
                toast.success("Topic renamed!");
            }
        } catch (err) {
            toast.error("Rename failed");
        }
    };

    const handleFileUpload = async (files: FileList | null) => {
        if (!files || !activeFolder) return;
        setIsUploading(true);
        
        const loadingToast = toast.loading(`Processing ${files.length} documents...`);
        
        try {
            for (const file of Array.from(files)) {
                if (file.type === 'application/pdf') {
                    // pdf.js rasterization logic (simplified)
                    await processPDF(file, activeFolder.id);
                } else {
                    const formData = new FormData();
                    formData.append('files', file);
                    formData.append('folderId', activeFolder.id);

                    await fetch('/api/teacher/knowledge/extract-multi', {
                        method: 'POST',
                        body: formData
                    });
                }
            }
            toast.success("Training content successfully extracted!", { id: loadingToast });
            fetchFolderDetail(activeFolder.id);
        } catch (err) {
            toast.error("Failed to process files", { id: loadingToast });
        } finally {
            setIsUploading(false);
        }
    };

    const processPDF = async (file: File, folderId: string) => {
        const loadingPage = toast.loading(`Rasterizing PDF: ${file.name}...`);
        try {
            // @ts-ignore
            const pdfjsLib = window['pdfjs-dist/build/pdf'];
            const pdfData = await file.arrayBuffer();
            const pdf = await pdfjsLib.getDocument({ data: pdfData }).promise;
            
            for (let i = 1; i <= pdf.numPages; i++) {
                const page = await pdf.getPage(i);
                const viewport = page.getViewport({ scale: 2.0 });
                const canvas = document.createElement('canvas');
                const context = canvas.getContext('2d');
                canvas.height = viewport.height;
                canvas.width = viewport.width;

                await page.render({ canvasContext: context!, viewport }).promise;
                const base64Image = canvas.toDataURL('image/jpeg', 0.8);

                await fetch('/api/extract', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ type: 'image', fileBase64: base64Image, folderId })
                });
            }
            toast.success(`Extracted ${pdf.numPages} pages from ${file.name}!`, { id: loadingPage });
        } catch (err) {
            toast.error(`PDF extraction failed for ${file.name}`, { id: loadingPage });
        }
    };

    const handleUrlTrain = async (type: 'URL' | 'YOUTUBE') => {
        const val = type === 'URL' ? urlInput : youtubeInput;
        if (!val || !activeFolder) return;
        
        setIsUploading(true);
        const loadingToast = toast.loading(`Scraping ${type === 'URL' ? 'Webpage' : 'YouTube transcript'}...`);
        
        try {
            const res = await fetch('/api/teacher/knowledge/extract-url', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url: val, type, folderId: activeFolder.id })
            });
            const data = await res.json();
            if (data.success) {
                toast.success("Content trained!", { id: loadingToast });
                if (type === 'URL') setUrlInput(''); else setYoutubeInput('');
                fetchFolderDetail(activeFolder.id);
            } else {
                toast.error(data.error || "Scraping failed", { id: loadingToast });
            }
        } catch (err) {
            toast.error("Failed to process URL", { id: loadingToast });
        } finally {
            setIsUploading(false);
        }
    };

    const handleGenerateQuestions = async () => {
        if (!activeFolder) return;
        setIsGenerating(true);
        const loadingToast = toast.loading(`Generating ${genConfig.count} questions from "${activeFolder.topicName}" folder...`);

        try {
            const res = await fetch('/api/student/practice/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    topic: activeFolder.topicName,
                    count: genConfig.count,
                    type: genConfig.types[0],
                    difficulty: genConfig.difficulties[0],
                    folderId: activeFolder.id,
                    bypassTokens: true,
                    forceAI: true 
                })
            });
            
            const data = await res.json();
            if (data.success) {
                toast.success(`Generated and Auto-Approved ${data.generated} questions!`, { id: loadingToast });
                setIsGenModalOpen(false);
            } else {
                toast.error(data.error || "Generation failed", { id: loadingToast });
            }
        } catch (err) {
            toast.error("Network error during generation", { id: loadingToast });
        } finally {
            setIsGenerating(false);
        }
    };

    const handleGenerateFlashcards = async () => {
        if (!activeFolder) return;
        setIsGeneratingFlashcards(true);
        const loadingToast = toast.loading(`Generating Flashcards from "${activeFolder.topicName}"...`);

        try {
            const res = await fetch('/api/teacher/knowledge/flashcards/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ folderId: activeFolder.id })
            });
            const data = await res.json();
            if (data.success) {
                toast.success(`Generated ${data.count} new Flashcards!`, { id: loadingToast });
            } else {
                toast.error(data.error || "Generation failed", { id: loadingToast });
            }
        } catch (err) {
            toast.error("Network error during flashcard generation", { id: loadingToast });
        } finally {
            setIsGeneratingFlashcards(false);
        }
    };

    if (isLoading) {
        return (
            <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8" aria-busy="true" aria-label="Loading topic folders">
                <div className="mb-6 h-10 w-64 rounded-xl bg-surface-muted motion-safe:animate-pulse" />
                <div className={`${PANEL} h-72 motion-safe:animate-pulse`} />
            </div>
        );
    }

    const sourceIcon = (type: string) => {
        const cls = 'h-5 w-5 shrink-0 text-muted-ink';
        if (type === 'PDF') return <FileText className={cls} aria-hidden />;
        if (type === 'URL') return <Globe className={cls} aria-hidden />;
        if (type === 'YOUTUBE') return <Youtube className={cls} aria-hidden />;
        if (type === 'WORD') return <FileCode className={cls} aria-hidden />;
        if (type === 'IMAGE') return <FileType className={cls} aria-hidden />;
        return null;
    };

    return (
        <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <Script src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js" strategy="afterInteractive" />
            <Script src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js" strategy="afterInteractive" />

            {!activeFolder ? (
                <>
                    <header>
                        <h1 className="font-display text-3xl font-semibold text-foreground">Topic Lab</h1>
                        <p className="mt-1 text-muted-ink">Topic folders are managed by admins. Open one to train on its sources and generate questions or flashcards.</p>
                    </header>
                    {folders.length === 0 ? (
                        <div className="dashboard-empty">
                            <h2 className="mb-1 font-display text-xl font-semibold text-foreground">No Training Folders Yet</h2>
                            <p className="text-muted-ink">Topic folders appear here once an admin creates them.</p>
                        </div>
                    ) : (
                        <div className={`${PANEL} overflow-x-auto`}>
                            <table className="w-full min-w-[520px] text-left text-sm">
                                <thead className="border-b border-border-subtle">
                                    <tr>
                                        <th scope="col" className="px-4 py-3 text-sm font-bold text-muted-ink">Topic</th>
                                        <th scope="col" className="px-4 py-3 text-sm font-bold text-muted-ink">Documents</th>
                                        <th scope="col" className="px-4 py-3 text-sm font-bold text-muted-ink">Status</th>
                                        <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border-subtle">
                                    {folders.map((folder) => (
                                        <tr key={folder.id} className="transition-colors duration-[var(--dur-micro)] hover:bg-surface-muted">
                                            <th scope="row" className="px-4 py-3">
                                                <button type="button" onClick={() => { setActiveFolder(folder); fetchFolderDetail(folder.id); }} className="inline-flex min-h-10 items-center gap-2 rounded-md text-left font-bold text-foreground underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                                                    <Folder className="h-4 w-4 shrink-0 text-muted-ink" aria-hidden />{folder.topicName}
                                                </button>
                                            </th>
                                            <td className="px-4 py-3 tabular-nums text-foreground">{folder._count?.documents || 0}</td>
                                            <td className="px-4 py-3"><span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-sm font-bold text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200">Active</span></td>
                                            <td className="px-4 py-3 text-right">
                                                <button type="button" onClick={() => handleRenameFolder(folder.id, folder.topicName)} aria-label={`Rename ${folder.topicName}`} title="Rename" className={ICON_BTN}>
                                                    <Pencil className="h-4 w-4" aria-hidden />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </>
            ) : (
                <>
                    <nav aria-label="Breadcrumb">
                        <button type="button" onClick={() => setActiveFolder(null)} className="inline-flex min-h-10 items-center gap-1 rounded-md text-sm font-bold text-brand underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                            <ChevronLeft className="h-4 w-4" aria-hidden />Back to Lab
                        </button>
                    </nav>
                    <header className="flex flex-wrap items-end justify-between gap-4">
                        <div>
                            <p className="text-sm text-muted-ink">Topic Folder</p>
                            <div className="flex items-center gap-2">
                                <h1 className="font-display text-3xl font-semibold text-foreground">{activeFolder.topicName}</h1>
                                <button type="button" onClick={() => handleRenameFolder(activeFolder.id, activeFolder.topicName)} aria-label={`Rename ${activeFolder.topicName}`} title="Rename" className={ICON_BTN}>
                                    <Pencil className="h-4 w-4" aria-hidden />
                                </button>
                            </div>
                            <p className="mt-1 text-sm text-muted-ink">{activeFolder.documents?.length || 0} Sources Trained</p>
                        </div>
                        <div className="flex flex-wrap gap-3">
                            <button type="button" onClick={handleGenerateFlashcards} disabled={isGeneratingFlashcards} className="app-secondary">
                                {isGeneratingFlashcards ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden /> : <Layers className="h-4 w-4" aria-hidden />}
                                Generate Flashcards
                            </button>
                            <button type="button" onClick={() => setIsGenModalOpen(true)} className="app-primary">
                                <Sparkles className="h-4 w-4" aria-hidden />
                                Generate Questions
                            </button>
                        </div>
                    </header>

                    <section aria-labelledby="kb-trainer" className={`${PANEL} p-6`}>
                        <h2 id="kb-trainer" className="mb-4 font-display text-xl font-semibold text-foreground">Universal Trainer</h2>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border-subtle p-6 text-center transition-colors duration-[var(--dur-micro)] hover:bg-surface-muted focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus">
                                <input
                                    type="file"
                                    multiple
                                    className="sr-only"
                                    onChange={(e) => handleFileUpload(e.target.files)}
                                    accept=".pdf,.docx,.jpg,.jpeg,.png"
                                />
                                <Upload className="mb-2 h-6 w-6 text-muted-ink" aria-hidden />
                                <span className="text-sm font-bold text-foreground">Choose files</span>
                                <span className="mt-1 text-sm text-muted-ink">PDF, DOCX or images</span>
                            </label>

                            <div className="space-y-3">
                                <div className="flex gap-2">
                                    <input
                                        type="url"
                                        aria-label="Web page link"
                                        placeholder="Paste Web URL..."
                                        value={urlInput}
                                        onChange={e => setUrlInput(e.target.value)}
                                        className="app-field min-w-0 flex-1"
                                    />
                                    <button type="button" onClick={() => handleUrlTrain('URL')} disabled={isUploading} className="app-secondary">Train</button>
                                </div>
                                <div className="flex gap-2">
                                    <input
                                        type="url"
                                        aria-label="YouTube video link"
                                        placeholder="YouTube Video Link..."
                                        value={youtubeInput}
                                        onChange={e => setYoutubeInput(e.target.value)}
                                        className="app-field min-w-0 flex-1"
                                    />
                                    <button type="button" onClick={() => handleUrlTrain('YOUTUBE')} disabled={isUploading} className="app-secondary">Train</button>
                                </div>
                            </div>
                        </div>

                        {isUploading && (
                            <p role="status" className="mt-4 flex items-center gap-3 rounded-2xl bg-surface-muted p-4 text-sm font-bold text-foreground">
                                <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden />
                                AI is extracting your mathematical context. Please wait...
                            </p>
                        )}
                    </section>

                    <section aria-labelledby="kb-sources">
                        <h2 id="kb-sources" className="mb-3 font-display text-xl font-semibold text-foreground">Training Sources ({activeFolder.documents?.length || 0})</h2>
                        {(activeFolder.documents?.length ?? 0) === 0 ? (
                            <p className="dashboard-empty text-sm">No sources yet. Add files or links above.</p>
                        ) : (
                            <ul className={`${PANEL} divide-y divide-border-subtle`}>
                                {activeFolder.documents?.map((doc) => (
                                    <li key={doc.id} className="flex items-center justify-between gap-4 px-5 py-3">
                                        <div className="flex min-w-0 items-center gap-3">
                                            {sourceIcon(doc.sourceType)}
                                            <div className="min-w-0">
                                                <h3 className="truncate text-sm font-bold text-foreground">{doc.title}</h3>
                                                <p className="text-sm text-muted-ink">Trained on {new Date(doc.createdAt).toLocaleDateString()}</p>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            aria-label={`Remove ${doc.title}`}
                                            title="Remove this source"
                                            onClick={async () => {
                                                if (!confirm("Remove this source?")) return;
                                                await fetch(`/api/teacher/knowledge/documents/${doc.id}`, { method: 'DELETE' });
                                                fetchFolderDetail(activeFolder.id);
                                            }}
                                            className={`${ICON_BTN} hover:text-rose-700 dark:hover:text-rose-300`}
                                        >
                                            <Trash2 className="h-4 w-4" aria-hidden />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                </>
            )}

            {isGenModalOpen && activeFolder && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4">
                    <div role="dialog" aria-modal="true" aria-labelledby="kb-gen-title" className="relative w-full max-w-xl rounded-3xl border border-border-subtle bg-surface p-6 shadow-[var(--shadow-card)] sm:p-8">
                        <button type="button" onClick={() => setIsGenModalOpen(false)} aria-label="Close" className={`${ICON_BTN} absolute right-4 top-4`}><X className="h-5 w-5" aria-hidden /></button>
                        <h2 id="kb-gen-title" className="mb-6 font-display text-2xl font-semibold text-foreground">Mass Quiz Builder</h2>
                        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                            <fieldset>
                                <legend className="mb-2 text-sm font-bold text-muted-ink">How many?</legend>
                                <div className="flex items-center gap-3">
                                    <button type="button" aria-label="Fewer questions" onClick={() => setGenConfig({...genConfig, count: Math.max(1, genConfig.count - 1)})} className={ICON_BTN}><Minus className="h-4 w-4" aria-hidden /></button>
                                    <span className="w-10 text-center text-2xl font-bold tabular-nums text-foreground" aria-live="polite">{genConfig.count}</span>
                                    <button type="button" aria-label="More questions" onClick={() => setGenConfig({...genConfig, count: Math.min(20, genConfig.count + 1)})} className={ICON_BTN}><Plus className="h-4 w-4" aria-hidden /></button>
                                </div>
                            </fieldset>
                            <fieldset>
                                <legend className="mb-2 text-sm font-bold text-muted-ink">Difficulty</legend>
                                <div className="flex flex-wrap gap-2">
                                    {['EASY', 'MEDIUM', 'HARD'].map(d => {
                                        const on = genConfig.difficulties.includes(d);
                                        return (
                                            <button key={d} type="button" aria-pressed={on} onClick={() => setGenConfig({...genConfig, difficulties: [d]})} className={`min-h-10 rounded-full px-4 text-sm font-bold transition-colors duration-[var(--dur-micro)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${on ? 'bg-foreground text-background' : 'border border-border-subtle text-foreground hover:bg-surface-muted active:bg-border-subtle'}`}>{d.charAt(0) + d.slice(1).toLowerCase()}</button>
                                        );
                                    })}
                                </div>
                            </fieldset>
                        </div>
                        <button type="button" onClick={handleGenerateQuestions} disabled={isGenerating} className="app-primary mt-8 w-full">
                            {isGenerating ? <><Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden /> Training...</> : <><Sparkles className="h-4 w-4" aria-hidden /> Execute Generation</>}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

const PANEL = 'rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]';
const ICON_BTN = 'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted-ink transition-colors duration-[var(--dur-micro)] hover:bg-surface-muted hover:text-foreground active:bg-border-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';
