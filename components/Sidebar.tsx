import React, { memo, useState } from 'react';
import { FeaturePageId, Page } from '../types';
import { sidebarData, SidebarItemConfig } from '../data/features';
import { motion } from 'motion/react';
import { Cpu, Home, Zap, ChevronRight } from 'lucide-react';
import { AlgoEditLogo } from './AlgoEditLogo';

interface SidebarProps {
    activePage: FeaturePageId | Page;
    onNavigate: (page: FeaturePageId | Page) => void;
    onPageNavigate: (page: Page) => void;
    isOpen: boolean;
    onToggle?: () => void;
}

// Map child tool IDs back to their parent section page so the sidebar highlights the active suite
const TOOL_TO_SECTION_MAP: Record<string, FeaturePageId> = {
    // AI Creator Suite (11)
    'ai-image-generator': 'section-creator-suite',
    'ai-video-generator': 'section-creator-suite',
    'ai-editing-suite': 'section-creator-suite',
    'advanced-ai-suite': 'section-creator-suite',
    'neural-editing': 'section-creator-suite',
    'poster-automation': 'section-creator-suite',
    'ai-design-studio': 'section-creator-suite',
    'ai-thumbnail-maker': 'section-creator-suite',
    'ai-template-hub': 'section-creator-suite',
    'adaptive-design': 'section-creator-suite',
    'interactive-editing': 'section-creator-suite',

    // AI Education Suite (5)
    'ai-tutor': 'section-education-suite',
    'homework-helper': 'section-education-suite',
    'diagram-creator': 'section-education-suite',
    'quiz-generator': 'section-education-suite',
    'visual-learning': 'section-education-suite',

    // AI Model Hub (41)
    'all-ai-models': 'section-model-hub',
    'effects-studio': 'section-model-hub',
    'lora-studio': 'section-model-hub',
    'face-swap': 'section-model-hub',
    'background-remover': 'section-model-hub',
    'green-screen': 'section-model-hub',
    'sketch-to-image': 'section-model-hub',
    'image-upscaler': 'section-model-hub',
    'photo-restoration': 'section-model-hub',
    'photo-colorizer': 'section-model-hub',
    'magic-eraser': 'section-model-hub',
    'image-expand': 'section-model-hub',
    'object-replace': 'section-model-hub',
    'canvas-expand': 'section-model-hub',
    'prompt-builder': 'section-model-hub',
    'product-studio': 'section-model-hub',
    'logo-creator': 'section-model-hub',
    'interior-designer': 'section-model-hub',
    'character-creator': 'section-model-hub',
    'anime-creator': 'section-model-hub',
    'pixel-studio': 'section-model-hub',
    'cinematic-fx': 'section-model-hub',
    'light-studio': 'section-model-hub',
    'world-builder': 'section-model-hub',
    'scene-creator': 'section-model-hub',
    'landscape-studio': 'section-model-hub',
    'motion-fx': 'section-model-hub',
    'video-enhancer': 'section-model-hub',
    'video-upscaler': 'section-model-hub',
    'lip-sync-studio': 'section-model-hub',
    'voice-clone': 'section-model-hub',
    'voice-generator': 'section-model-hub',
    'speech-transcriber': 'section-model-hub',
    'thumbnail-creator': 'section-model-hub',
    'poster-creator': 'section-model-hub',
    'social-studio': 'section-model-hub',
    'background-creator': 'section-model-hub',
    'depth-creator': 'section-model-hub',
    '3d-creator': 'section-model-hub',
    'animation-studio': 'section-model-hub',
    'smart-reframe': 'section-model-hub',

    // AI Animator (6)
    'anim-keyframe-tween': 'section-ai-animator',
    'anim-puppet-rig': 'section-ai-animator',
    'anim-sprite-forge': 'section-ai-animator',
    'anim-parallax-depth': 'section-ai-animator',
    'anim-kinetic-type': 'section-ai-animator',
    'anim-onion-skin': 'section-ai-animator',

    // Timeline & Cut Editor (6)
    'edit-timeline-composer': 'section-timeline-editor',
    'edit-transcript-cut': 'section-timeline-editor',
    'edit-kinetic-captions': 'section-timeline-editor',
    'edit-scene-detector': 'section-timeline-editor',
    'edit-broll-matcher': 'section-timeline-editor',
    'edit-master-exporter': 'section-timeline-editor',

    // Color & Finishing Lab (5)
    'color-lut-grader': 'section-color-finishing',
    'color-shot-match': 'section-color-finishing',
    'color-skin-retouch': 'section-color-finishing',
    'color-hdr-scopes': 'section-color-finishing',
    'color-film-texture': 'section-color-finishing',

    // Audio & Music Studio (5)
    'audio-stem-splitter': 'section-ai-audio-studio',
    'audio-music-forge': 'section-ai-audio-studio',
    'audio-voice-master': 'section-ai-audio-studio',
    'audio-beat-sync': 'section-ai-audio-studio',
    'audio-dubbing-sync': 'section-ai-audio-studio',

    // Brand & Batch Engine (5)
    'batch-csv-generator': 'section-brand-batch',
    'batch-3d-mockup': 'section-brand-batch',
    'batch-brand-vault': 'section-brand-batch',
    'batch-reverse-prompt': 'section-brand-batch',
    'batch-compare-slider': 'section-brand-batch',
};

const Sidebar = memo(({ activePage, onNavigate, onPageNavigate, isOpen }: SidebarProps) => {
    const [workspaceCollapsed, setWorkspaceCollapsed] = useState<boolean>(false);

    const parentSection = TOOL_TO_SECTION_MAP[activePage as string];

    const renderLink = (item: SidebarItemConfig) => {
        const isActive = activePage === item.id || (parentSection && parentSection === item.id);
        const isDashboard = item.id === 'home-main';

        if (isDashboard) {
            return (
                <button
                    key={item.id}
                    onClick={(e) => {
                        e.preventDefault();
                        if (item.id) onNavigate(item.id);
                    }}
                    className={`relative w-full group flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-colors duration-200 mb-1 outline-none border cursor-pointer ${
                        isActive
                            ? 'bg-white/10 text-white border-white/20'
                            : 'text-[#A8B0B7] border-transparent hover:bg-white/5 hover:text-white'
                    }`}
                >
                    <div className={`p-1.5 rounded-lg border flex items-center justify-center transition-colors shrink-0 ${
                        isActive
                            ? 'bg-white/15 border-white/30 text-white'
                            : 'bg-[#050709] border-[#26313A] text-[#A8B0B7] group-hover:bg-[#10161B] group-hover:border-[#AFC3CF]/40 group-hover:text-white'
                    }`}>
                        <Home size={15} />
                    </div>
                    <span className="text-[13px] font-semibold tracking-wide whitespace-nowrap truncate">Dashboard</span>
                </button>
            );
        }

        return (
            <button
                key={item.id}
                onClick={(e) => {
                    e.preventDefault();
                    if (item.id) onNavigate(item.id);
                }}
                className={`relative w-full group flex items-center gap-3 px-3.5 py-2 rounded-xl transition-colors duration-200 mb-1 outline-none border cursor-pointer ${
                    isActive
                        ? 'bg-white/10 text-white border-white/20'
                        : 'text-[#A8B0B7] border-transparent hover:bg-white/5 hover:text-white'
                }`}
            >
                <div className={`p-1.5 rounded-lg border flex items-center justify-center transition-colors shrink-0 ${
                    isActive
                        ? 'bg-white/15 border-white/30 text-white'
                        : 'bg-[#050709] border-[#26313A] text-[#A8B0B7] group-hover:bg-[#10161B] group-hover:border-[#AFC3CF]/40 group-hover:text-white'
                }`}>
                    {item.icon ? React.cloneElement(item.icon as React.ReactElement, { size: 15 } as any) : <Cpu size={15} />}
                </div>

                <span className="text-[13px] font-semibold tracking-wide text-left flex-grow truncate">{item.name}</span>
                {item.featureCount !== undefined && (
                    <span className={`text-[11px] font-mono tabular-nums shrink-0 transition-colors ${
                        isActive ? 'text-white font-bold' : 'text-[#8DB8CC]/80 group-hover:text-white'
                    }`}>
                        {item.featureCount}
                    </span>
                )}
            </button>
        );
    };

    const sections: { title: string; isCollapsible: boolean; items: SidebarItemConfig[] }[] = [];
    let currentCategoryName = 'Dashboard';
    let currentItems: SidebarItemConfig[] = [];

    sidebarData.forEach((item) => {
        if (item.type === 'header') {
            if (currentItems.length > 0) {
                sections.push({
                    title: currentCategoryName,
                    isCollapsible: false,
                    items: currentItems
                });
            }
            currentCategoryName = item.name || '';
            currentItems = [];
        } else if (item.type === 'divider') {
            if (currentItems.length > 0) {
                sections.push({
                    title: currentCategoryName,
                    isCollapsible: currentCategoryName === 'My Workspace',
                    items: currentItems
                });
            }
            currentCategoryName = 'My Workspace';
            currentItems = [];
        } else if (item.type !== 'button-secondary') {
            currentItems.push(item);
        }
    });

    if (currentItems.length > 0) {
        sections.push({
            title: currentCategoryName,
            isCollapsible: currentCategoryName === 'My Workspace',
            items: currentItems
        });
    }

    return (
        <aside className={`h-full bg-gradient-to-b from-[#0A0E12] to-[#050709] border-r border-[#26313A] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] z-20 flex-shrink-0 relative overflow-hidden ${isOpen ? 'w-64 opacity-100' : 'w-0 opacity-0 border-r-0'}`}>
            <div className="h-full flex flex-col p-4 w-64 relative z-10">

                {/* Logo */}
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/5 px-1">
                    <div className="cursor-pointer" onClick={() => onNavigate('home')}>
                        <AlgoEditLogo size="sm" />
                    </div>
                </div>

                {/* Navigation Menu */}
                <div className="flex-grow overflow-y-auto no-scrollbar pr-1 -mr-1">
                    <nav className="flex flex-col gap-3">
                        {sections.map((section, secIdx) => {
                            if (section.isCollapsible) {
                                return (
                                    <div key={`sec-${secIdx}`} className="flex flex-col pt-2 border-t border-white/5">
                                        <button
                                            onClick={() => setWorkspaceCollapsed(prev => !prev)}
                                            className="w-full flex items-center justify-between px-3 py-1.5 mb-1 text-[11px] font-semibold tracking-wide text-slate-400 hover:text-white transition-colors cursor-pointer"
                                        >
                                            <span>{section.title}</span>
                                            <ChevronRight
                                                size={13}
                                                className={`text-slate-500 transition-transform duration-200 ${workspaceCollapsed ? '' : 'rotate-90 text-slate-300'}`}
                                            />
                                        </button>

                                        <motion.div
                                            initial={false}
                                            animate={{
                                                height: workspaceCollapsed ? 0 : 'auto',
                                                opacity: workspaceCollapsed ? 0 : 1
                                            }}
                                            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                                            className="overflow-hidden flex flex-col"
                                        >
                                            {section.items.map((item) => renderLink(item))}
                                        </motion.div>
                                    </div>
                                );
                            }

                            return (
                                <div key={`sec-${secIdx}`} className="flex flex-col">
                                    {section.title !== 'Dashboard' && (
                                        <div className="px-3 py-1.5 mb-1 flex items-center justify-between border-t border-white/5 pt-3">
                                            <span className="text-[11px] font-semibold text-slate-400 tracking-wide">
                                                {section.title === 'STUDIO SECTIONS' ? 'Studio Sections' : section.title}
                                            </span>
                                            <span className="text-[10px] font-mono text-slate-500 tabular-nums">
                                                {section.items.length} Pages
                                            </span>
                                        </div>
                                    )}
                                    {section.items.map((item) => renderLink(item))}
                                </div>
                            );
                        })}
                    </nav>
                </div>

                {/* Footer - Upgrade Card */}
                <div className="mt-auto pt-3 border-t border-white/5">
                    {sidebarData
                        .filter(item => item.type === 'button-secondary')
                        .map(() => (
                            <div
                                key="premium-upgrade-wrap"
                                className="rounded-xl border border-[#26313A] bg-[#0D1318] p-3.5 hover:border-[#AFC3CF]/40 transition-colors"
                            >
                                <div className="flex items-center gap-2.5">
                                    <div className="p-2 rounded-lg bg-white/10 border border-white/15 text-[#E8F0F4] shrink-0">
                                        <Zap size={14} className="text-white" />
                                    </div>
                                    <div className="flex-grow min-w-0">
                                        <h4 className="text-[13px] font-bold text-white truncate">Unlimited Creator</h4>
                                        <p className="text-[11px] text-[#A8B0B7] truncate">Unlock all studio sections</p>
                                    </div>
                                </div>

                                <button
                                    onClick={() => onPageNavigate('pricing')}
                                    className="w-full mt-3 py-2 px-4 rounded-lg bg-[#E8F0F4] hover:bg-white text-[#050709] font-bold text-xs tracking-wide transition-colors cursor-pointer text-center whitespace-nowrap"
                                >
                                    Upgrade Plan
                                </button>
                            </div>
                        ))}
                </div>
            </div>
        </aside>
    );
});

Sidebar.displayName = 'Sidebar';

export default Sidebar;
