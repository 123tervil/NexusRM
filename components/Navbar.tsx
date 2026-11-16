'use client';

import React from 'react';
import { 
  Users, 
  Landmark, 
  Plus, 
  RefreshCw, 
  Columns, 
  Palette,
  Layers
} from 'lucide-react';

interface NavbarProps {
  activeTab: 'entities' | 'coalitions';
  setActiveTab: (tab: 'entities' | 'coalitions') => void;
  isNeo4jConnected: boolean;
  entitiesCount: number;
  coalitionsCount: number;
  onRefresh: () => void;
  onOpenAddEntity: () => void;
  onOpenAddCoalition: () => void;
  onOpenManageColumns: () => void;
  currentTheme?: string;
  onThemeChange?: (theme: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  isNeo4jConnected,
  entitiesCount,
  coalitionsCount,
  onRefresh,
  onOpenAddEntity,
  onOpenAddCoalition,
  onOpenManageColumns,
  currentTheme = 'dim',
  onThemeChange,
}) => {
  const themes = ['dim', 'business', 'corporate', 'nord', 'night', 'dark', 'light'];

  return (
    <header className="navbar bg-base-100 border-b border-base-200 px-4 min-h-[4rem] z-30 shadow-sm">
      {/* Brand & Stats */}
      <div className="navbar-start gap-3">
        <div className="flex items-center gap-2.5">
          <div className="avatar placeholder">
            <div className="bg-primary text-primary-content rounded-lg w-8 h-8 flex items-center justify-center font-bold text-sm">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-base tracking-tight text-base-content">
                NexusRM
              </span>
              <span className="badge badge-neutral badge-xs font-mono text-[10px]">
                v1.0
              </span>
            </div>
            <p className="text-xs text-base-content/60">Relationship & Coalition Workspace</p>
          </div>
        </div>

        {/* Database Status Badge */}
        <div className="hidden sm:inline-flex ml-2">
          {isNeo4jConnected ? (
            <div className="badge badge-success badge-sm gap-1.5 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-success-content animate-pulse"></span>
              <span>Neo4j Live</span>
            </div>
          ) : (
            <div className="badge badge-warning badge-sm gap-1.5 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-warning-content"></span>
              <span>Local Store</span>
            </div>
          )}
        </div>
      </div>

      {/* Center Tabs: Entities vs Coalitions */}
      <div className="navbar-center">
        <div role="tablist" className="tabs tabs-boxed bg-base-200 p-1">
          <button
            role="tab"
            onClick={() => setActiveTab('entities')}
            className={`tab tab-sm font-medium gap-2 ${
              activeTab === 'entities' ? 'tab-active !bg-primary !text-primary-content' : ''
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Entities Grid</span>
            <span className={`badge badge-xs font-mono ${
              activeTab === 'entities' ? 'badge-neutral' : 'badge-ghost opacity-70'
            }`}>
              {entitiesCount}
            </span>
          </button>

          <button
            role="tab"
            onClick={() => setActiveTab('coalitions')}
            className={`tab tab-sm font-medium gap-2 ${
              activeTab === 'coalitions' ? 'tab-active !bg-primary !text-primary-content' : ''
            }`}
          >
            <Landmark className="w-4 h-4" />
            <span>Coalitions</span>
            <span className={`badge badge-xs font-mono ${
              activeTab === 'coalitions' ? 'badge-neutral' : 'badge-ghost opacity-70'
            }`}>
              {coalitionsCount}
            </span>
          </button>
        </div>
      </div>

      {/* Actions */}
      <div className="navbar-end gap-2">
        {/* Theme Picker Dropdown */}
        <div className="dropdown dropdown-end">
          <div tabIndex={0} role="button" className="btn btn-ghost btn-sm btn-square" title="Change Theme">
            <Palette className="w-4 h-4" />
          </div>
          <ul
            tabIndex={0}
            className="dropdown-content menu p-2 shadow-xl bg-base-200 rounded-box w-36 text-xs z-50 border border-base-300"
          >
            <li className="menu-title text-[10px] uppercase font-bold tracking-wider opacity-60">Theme</li>
            {themes.map((t) => (
              <li key={t}>
                <button
                  onClick={() => onThemeChange && onThemeChange(t)}
                  className={`capitalize ${currentTheme === t ? 'active font-bold' : ''}`}
                >
                  {t}
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Refresh */}
        <button
          onClick={onRefresh}
          className="btn btn-ghost btn-sm btn-square"
          title="Refresh Graph Data"
        >
          <RefreshCw className="w-4 h-4" />
        </button>

        {/* Manage Columns */}
        <button
          onClick={onOpenManageColumns}
          className="btn btn-ghost btn-sm gap-1.5 border border-base-300"
          title="Manage, rename, configure and add columns"
        >
          <Columns className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Columns</span>
        </button>

        {/* Add Entity / Coalition Button */}
        {activeTab === 'coalitions' ? (
          <button
            onClick={onOpenAddCoalition}
            className="btn btn-primary btn-sm gap-1.5 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>New Coalition</span>
          </button>
        ) : (
          <button
            onClick={onOpenAddEntity}
            className="btn btn-primary btn-sm gap-1.5 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>New Entity</span>
          </button>
        )}
      </div>
    </header>
  );
};
