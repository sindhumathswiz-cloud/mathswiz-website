'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { 
    Layers, 
    Plus, 
    Check, 
    CheckSquare,
    Square,
    RefreshCw,
    GraduationCap,
    BookOpen,
    FolderTree,
    Hash,
    AlertCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';

interface TaxonomyItem {
    id: string;
    name: string;
    type: string;
    parentId: string | null;
    boardType: string | null;
    _count?: { questionTags: number };
}

interface TaxonomyCascadeSelectorProps {
    selectedIds: string[];
    onSelectMultiple: (ids: string[]) => void;
    singleSelect?: boolean;
    onSelect?: (id: string) => void;
}

const BOARDS = ['CBSE', 'NDA', 'CUET'] as const;

export default function TaxonomyCascadeSelector({ 
    selectedIds, 
    onSelectMultiple,
    singleSelect = false,
    onSelect,
}: TaxonomyCascadeSelectorProps) {
    const [selBoard, setSelBoard] = useState<string>('');
    const [selClassId, setSelClassId] = useState<string>('');
    const [selSubjectId, setSelSubjectId] = useState<string>('');
    const [selTopicId, setSelTopicId] = useState<string>('');

    const [classes, setClasses] = useState<TaxonomyItem[]>([]);
    const [subjects, setSubjects] = useState<TaxonomyItem[]>([]);
    const [topics, setTopics] = useState<TaxonomyItem[]>([]);
    const [subtopics, setSubtopics] = useState<TaxonomyItem[]>([]);

    const [loadingClasses, setLoadingClasses] = useState(false);
    const [loadingSubjects, setLoadingSubjects] = useState(false);
    const [loadingTopics, setLoadingTopics] = useState(false);
    const [loadingSubtopics, setLoadingSubtopics] = useState(false);

    const fetcher = async (url: string) => {
        const res = await fetch(url);
        if (!res.ok) throw new Error('Fetch failed');
        return res.json();
    };

    // Fetch classes when board changes
    useEffect(() => {
        if (!selBoard) {
            setClasses([]);
            setSelClassId('');
            return;
        }
        setLoadingClasses(true);
        fetcher(`/api/taxonomy/cascade?board=${selBoard}`)
            .then(data => {
                if (data.classes) setClasses(data.classes);
            })
            .catch(() => toast.error('Failed to load classes'))
            .finally(() => setLoadingClasses(false));
    }, [selBoard]);

    // Fetch subjects when class changes
    useEffect(() => {
        if (!selClassId) {
            setSubjects([]);
            setSelSubjectId('');
            return;
        }
        setLoadingSubjects(true);
        fetcher(`/api/taxonomy/cascade?classId=${selClassId}`)
            .then(data => {
                if (data.subjects) setSubjects(data.subjects);
            })
            .catch(() => toast.error('Failed to load subjects'))
            .finally(() => setLoadingSubjects(false));
    }, [selClassId]);

    // Fetch topics when subject changes
    useEffect(() => {
        if (!selSubjectId) {
            setTopics([]);
            setSelTopicId('');
            return;
        }
        setLoadingTopics(true);
        fetcher(`/api/taxonomy/cascade?subjectId=${selSubjectId}`)
            .then(data => {
                if (data.topics) setTopics(data.topics);
            })
            .catch(() => toast.error('Failed to load topics'))
            .finally(() => setLoadingTopics(false));
    }, [selSubjectId]);

    // Fetch subtopics when topic changes
    useEffect(() => {
        if (!selTopicId) {
            setSubtopics([]);
            return;
        }
        setLoadingSubtopics(true);
        fetcher(`/api/taxonomy/cascade?topicId=${selTopicId}`)
            .then(data => {
                if (data.subtopics) setSubtopics(data.subtopics);
            })
            .catch(() => toast.error('Failed to load subtopics'))
            .finally(() => setLoadingSubtopics(false));
    }, [selTopicId]);

    // Reset downstream selections when upstream changes
    useEffect(() => {
        setSelClassId('');
        setSelSubjectId('');
        setSelTopicId('');
        setSubjects([]);
        setTopics([]);
        setSubtopics([]);
    }, [selBoard]);

    useEffect(() => {
        setSelSubjectId('');
        setSelTopicId('');
        setTopics([]);
        setSubtopics([]);
    }, [selClassId]);

    useEffect(() => {
        setSelTopicId('');
        setSubtopics([]);
    }, [selSubjectId]);

    const allSelectableIds = useMemo(() => {
        return [...topics.map(t => t.id), ...subtopics.map(s => s.id)];
    }, [topics, subtopics]);

    const isItemSelected = (id: string) => {
        if (singleSelect) return selectedIds.length === 1 && selectedIds[0] === id;
        return selectedIds.includes(id);
    };

    const toggleItem = (id: string) => {
        if (singleSelect) {
            onSelect?.(id);
            onSelectMultiple([id]);
        } else {
            const next = selectedIds.includes(id)
                ? selectedIds.filter(x => x !== id)
                : [...selectedIds, id];
            onSelectMultiple(next);
        }
    };

    const toggleAll = () => {
        if (selectedIds.length === allSelectableIds.length && allSelectableIds.length > 0) {
            onSelectMultiple(selectedIds.filter(id => !allSelectableIds.includes(id)));
        } else {
            const others = selectedIds.filter(id => !allSelectableIds.includes(id));
            onSelectMultiple([...others, ...allSelectableIds]);
        }
    };

    const handleBoardChange = (board: string) => {
        setSelBoard(board);
    };

    const handleClassSelect = (classId: string) => {
        setSelClassId(classId);
    };

    const handleSubjectSelect = (subjectId: string) => {
        setSelSubjectId(subjectId);
    };

    const handleTopicSelect = (topicId: string) => {
        setSelTopicId(topicId);
    };

    const typeIcon = (type: string) => {
        switch (type) {
            case 'CLASS': return <GraduationCap className="w-4 h-4" aria-hidden="true" />;
            case 'SUBJECT': return <BookOpen className="w-4 h-4" aria-hidden="true" />;
            case 'TOPIC': return <FolderTree className="w-4 h-4" aria-hidden="true" />;
            case 'SUBTOPIC': return <Hash className="w-4 h-4" aria-hidden="true" />;
            default: return null;
        }
    };

    const chip = (on: boolean) => `inline-flex min-h-10 items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-colors duration-[var(--dur-micro)] motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80 ${
        on
            ? 'border-foreground bg-foreground text-background'
            : 'border-border-subtle bg-surface text-foreground hover:bg-surface-muted'
    }`;
    const tile = (on: boolean) => `w-full flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left text-sm font-semibold transition-colors duration-[var(--dur-micro)] motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80 ${
        on
            ? 'border-foreground bg-foreground text-background'
            : 'border-border-subtle bg-surface text-foreground hover:bg-surface-muted'
    }`;
    const stepHead = (n: number, label: string, id: string, note?: string) => (
        <p id={id} className="text-sm font-semibold text-foreground">
            <span className="mr-2 tabular-nums text-muted-ink">{n}.</span>{label}
            {note && <span className="ml-1 font-normal text-muted-ink">({note})</span>}
        </p>
    );
    const quiet = 'text-sm text-muted-ink';
    const empty = 'col-span-full rounded-2xl border border-dashed border-border-subtle py-6 text-center text-sm text-muted-ink';
    const count = 'shrink-0 rounded-full bg-surface-muted px-2 py-0.5 text-xs font-medium tabular-nums text-muted-ink';
    const reveal = { initial: { opacity: 0 }, animate: { opacity: 1 } };

    return (
        <div className="relative flex w-full flex-col gap-6 text-foreground">
            {/* Header */}
            <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-foreground">Curriculum</span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-muted-ink">
                    <Layers className="w-3 h-3" aria-hidden="true" />
                    {classes.length} Classes
                </span>
                {selectedIds.length > 0 && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-foreground px-2.5 py-0.5 text-xs font-semibold text-background">
                        <CheckSquare className="w-3 h-3" aria-hidden="true" />
                        {selectedIds.length} Topics Selected
                    </span>
                )}
            </div>

            <div className="space-y-6">
                {/* STEP 1: BOARD */}
                <div className="space-y-3">
                    {stepHead(1, 'Select Board', 'taxonomy-board')}
                    <div role="group" aria-labelledby="taxonomy-board" className="flex flex-wrap gap-2">
                        {BOARDS.map(board => (
                            <button
                                key={board}
                                type="button"
                                onClick={() => handleBoardChange(board)}
                                aria-pressed={selBoard === board}
                                className={chip(selBoard === board)}
                            >
                                {board.replace('_', ' ')}
                            </button>
                        ))}
                    </div>
                </div>

                {/* STEP 2: CLASS */}
                <AnimatePresence>
                    {selBoard && (
                        <motion.div {...reveal} className="space-y-3">
                            {stepHead(2, 'Select Class', 'taxonomy-class')}
                            <div role="group" aria-labelledby="taxonomy-class" className="flex flex-wrap gap-2">
                                {loadingClasses ? (
                                    <span className={quiet}>Loading...</span>
                                ) : classes.length === 0 ? (
                                    <span className={quiet}>No classes found for this board</span>
                                ) : (
                                    classes.map(cls => (
                                        <button
                                            key={cls.id}
                                            type="button"
                                            onClick={() => handleClassSelect(cls.id)}
                                            aria-pressed={selClassId === cls.id}
                                            className={chip(selClassId === cls.id)}
                                        >
                                            {typeIcon(cls.type)}
                                            {cls.name}
                                        </button>
                                    ))
                                )}
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* STEP 3: SUBJECT */}
                <AnimatePresence>
                    {selClassId && (
                        <motion.div {...reveal} className="space-y-3">
                            {stepHead(3, 'Select Subject', 'taxonomy-subject')}
                            <div role="group" aria-labelledby="taxonomy-subject" className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                {loadingSubjects ? (
                                    <span className={`${quiet} col-span-full`}>Loading...</span>
                                ) : subjects.length === 0 ? (
                                    <span className={`${quiet} col-span-full`}>No subjects found</span>
                                ) : (
                                    subjects.map(sub => (
                                        <button
                                            key={sub.id}
                                            type="button"
                                            onClick={() => handleSubjectSelect(sub.id)}
                                            aria-pressed={selSubjectId === sub.id}
                                            className={tile(selSubjectId === sub.id)}
                                        >
                                            <span className="flex min-w-0 items-center gap-2">
                                                {typeIcon(sub.type)}
                                                <span className="truncate">{sub.name}</span>
                                            </span>
                                        </button>
                                    ))
                                )}
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* STEP 4: TOPICS (Multi-select) */}
                <AnimatePresence>
                    {selSubjectId && (
                        <motion.div {...reveal} className="space-y-3">
                            <div className="flex items-center justify-between gap-3">
                                {stepHead(4, 'Select Topics', 'taxonomy-topics', 'multi-select')}
                                {allSelectableIds.length > 0 && !singleSelect && (
                                    <button
                                        type="button"
                                        onClick={toggleAll}
                                        className="min-h-10 rounded-full px-3 text-sm font-semibold text-brand hover:bg-surface-muted transition-colors duration-[var(--dur-micro)] motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80"
                                    >
                                        {selectedIds.length === allSelectableIds.length ? 'Deselect All' : 'Select All'}
                                    </button>
                                )}
                            </div>

                            <div role="group" aria-labelledby="taxonomy-topics" className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {loadingTopics ? (
                                    <span className={`${quiet} col-span-full`}>Loading...</span>
                                ) : topics.length === 0 ? (
                                    <div className={empty}>
                                        No topics found for this subject
                                    </div>
                                ) : (
                                    topics.map(topic => (
                                        <button
                                            key={topic.id}
                                            type="button"
                                            onClick={() => toggleItem(topic.id)}
                                            aria-pressed={isItemSelected(topic.id)}
                                            className={tile(isItemSelected(topic.id))}
                                        >
                                            <span className="flex items-center gap-3 min-w-0">
                                                {singleSelect ? (
                                                    isItemSelected(topic.id)
                                                        ? <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                                                        : <span className="w-4 h-4 shrink-0" aria-hidden="true" />
                                                ) : (
                                                    isItemSelected(topic.id)
                                                        ? <CheckSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
                                                        : <Square className="w-4 h-4 shrink-0 text-muted-ink" aria-hidden="true" />
                                                )}
                                                <span className="truncate">{topic.name}</span>
                                            </span>
                                            {topic._count && topic._count.questionTags > 0 && (
                                                <span className={count}>{topic._count.questionTags} Qs</span>
                                            )}
                                        </button>
                                    ))
                                )}
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* STEP 5: SUBTOPICS (Multi-select) */}
                <AnimatePresence>
                    {selTopicId && (
                        <motion.div {...reveal} className="space-y-3">
                            {stepHead(5, 'Select Sub-Topics', 'taxonomy-subtopics', 'multi-select')}

                            <div role="group" aria-labelledby="taxonomy-subtopics" className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {loadingSubtopics ? (
                                    <span className={`${quiet} col-span-full`}>Loading...</span>
                                ) : subtopics.length === 0 ? (
                                    <div className={empty}>
                                        No subtopics yet.
                                    </div>
                                ) : (
                                    subtopics.map(subtopic => (
                                        <button
                                            key={subtopic.id}
                                            type="button"
                                            onClick={() => toggleItem(subtopic.id)}
                                            aria-pressed={isItemSelected(subtopic.id)}
                                            className={tile(isItemSelected(subtopic.id))}
                                        >
                                            <span className="flex items-center gap-3 min-w-0">
                                                {isItemSelected(subtopic.id)
                                                    ? <CheckSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
                                                    : <Square className="w-4 h-4 shrink-0 text-muted-ink" aria-hidden="true" />
                                                }
                                                <span className="truncate">{subtopic.name}</span>
                                            </span>
                                            {subtopic._count && subtopic._count.questionTags > 0 && (
                                                <span className={count}>{subtopic._count.questionTags} Qs</span>
                                            )}
                                        </button>
                                    ))
                                )}
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
}
