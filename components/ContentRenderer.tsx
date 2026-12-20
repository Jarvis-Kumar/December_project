
import React from 'react';
import { Page, User, Asset, FeaturePageId, StudioTab, PreloadedAssetState, OnNavigateType } from '../types';
import FeaturePage from './FeaturePage';
import { featuresData, getStudioForFeature } from '../data/features';
import CreativeStudio from './CreativeStudio';
import PlaceholderStudio from './PlaceholderStudio';
import StudioDashboard from './StudioDashboard';
import SectionCategoryHubPage from './SectionCategoryHubPage';
import CinemaDirectorStudio from './CinemaDirectorStudio';
import BlueprintStudio from './BlueprintStudio';
import { AlgoAssistantWorkspace } from './AlgoAssistantWorkspace';

interface ContentRendererProps {
  activePage: FeaturePageId;
  viewMode: 'info' | 'tool';
  onLaunchTool: (page: FeaturePageId, assets?: PreloadedAssetState) => void;
  preloadedAssetState: PreloadedAssetState | null;
  user: User | null;
  onNavigate: OnNavigateType;
  onUpdateUser: (updates: Partial<User>) => Promise<void>;
  requireSignIn: () => boolean;
  userTokens: number;
  hasTokens: (amount: number) => boolean;
  deductTokens: (amount: number, description?: string) => boolean;
  onMediaGenerated: (name: string, type: Asset['type'], size: number, url: string) => void;
  isFloatingAssistantVisible?: boolean;
  onToggleFloatingAssistant?: (visible: boolean) => void;
}

const ContentRenderer: React.FC<ContentRendererProps> = (props) => {
    const { activePage, viewMode, onLaunchTool, onNavigate } = props;
    
    // Dedicated Section Category Hub Page handling
    if (activePage.startsWith('section-')) {
        return <SectionCategoryHubPage sectionId={activePage} onNavigate={onNavigate} user={props.user} />;
    }

    // Standalone High-End Flagship Cinema & Enterprise Movie Creator Interface
    if (activePage === 'cinema-director' || (activePage as string) === 'movie-studio') {
        return (
            <CinemaDirectorStudio
                user={props.user}
                onNavigate={onNavigate}
                requireSignIn={props.requireSignIn}
                userTokens={props.userTokens}
                hasTokens={props.hasTokens}
                deductTokens={props.deductTokens}
                onMediaGenerated={props.onMediaGenerated}
                preloadedAssetState={props.preloadedAssetState}
            />
        );
    }

    // Standalone Multi-Page Architectural & Engineering Blueprint Studio
    if (activePage === 'blueprint-studio') {
        return (
            <BlueprintStudio
                user={props.user}
                onNavigate={onNavigate}
                requireSignIn={props.requireSignIn}
                userTokens={props.userTokens}
                hasTokens={props.hasTokens}
                deductTokens={props.deductTokens}
                onMediaGenerated={props.onMediaGenerated}
                preloadedAssetState={props.preloadedAssetState}
            />
        );
    }

    // Standalone Algo Assistant Workspace under Blueprint section
    if (activePage === 'algo-assistant') {
        return (
            <AlgoAssistantWorkspace
                user={props.user}
                userTokens={props.userTokens}
                onNavigate={onNavigate}
                isFloatingVisible={props.isFloatingAssistantVisible}
                onToggleFloatingVisible={props.onToggleFloatingAssistant}
            />
        );
    }

    const feature = featuresData[activePage];
    const studioType = getStudioForFeature(activePage);

    // Dashboard handling
    if (activePage === 'home-main') {
        return <StudioDashboard onLaunch={(id) => onLaunchTool(id as FeaturePageId)} onNavigate={onNavigate} />;
    }

    // Redirect sidebar placeholders to CreativeStudio
    if (['pro-effects', 'fun-effects', 'photo-effects', 'ai-tools', 'app-page', 'api-page'].includes(activePage)) {
         return <CreativeStudio {...props} initialActiveTool={activePage} />;
    }

    // Show the studio for the feature.
    if (feature || studioType) {
        switch (studioType) {
            case 'Creative':
            case 'Avatar':
            case 'Shorts':
            case 'Workspace':
            case 'Account':
            default:
                return <CreativeStudio {...props} initialActiveTool={activePage} />;
        }
    }

    // Fallback -> Creative Studio
    return <CreativeStudio {...props} initialActiveTool={activePage} />;
};

export default ContentRenderer;
