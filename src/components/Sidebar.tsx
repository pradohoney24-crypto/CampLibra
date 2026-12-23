import React from 'react';
import {
  ArrowLeftRight,
  BookMarked,
  BookOpen,
  ClipboardList,
  FileBarChart2,
  FolderKanban,
  LayoutGrid,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import type { Staff } from '../types/library';

export type NavSection =
  | 'overview'
  | 'shelves'
  | 'catalogue'
  | 'ledger'
  | 'issue-return'
  | 'directory'
  | 'reports'
  | 'blueprint';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  staffList: Staff[];
  activeStaffId: string;
  onSelectStaff: (staffId: string) => void;
  overdueCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const PRIMARY_NAV: {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'shelves', label: 'Book & Shelves', icon: FolderKanban },
  { id: 'catalogue', label: 'Book Catalogue', icon: BookOpen },
  { id: 'ledger', label: 'Borrowing Ledger', icon: ClipboardList },
  { id: 'issue-return', label: 'Issue & Return', icon: ArrowLeftRight },
  { id: 'directory', label: 'Staff & Borrowers', icon: Users },
];

const SECONDARY_NAV: {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'reports', label: 'Reports & Exports', icon: FileBarChart2 },
  { id: 'blueprint', label: 'System Blueprint', icon: ShieldCheck },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  staffList,
  activeStaffId,
  onSelectStaff,
  overdueCount,
  mobileOpen,
  onCloseMobile,
}) => {
  const activeStaff =
    staffList.find((s) => s.StaffID === activeStaffId) ?? staffList[0];

  const handleNavigate = (section: NavSection) => {
    onSelectSection(section);
    onCloseMobile();
  };

  const sidebarContent = (
    <aside className="flex h-full w-64 flex-col justify-between bg-[#FACC15] text-slate-950 border-r border-amber-400/70 select-none">
      <div className="p-4 space-y-4">
        {/* Brand Header matching reference image */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-600 text-white shadow-xs">
              <BookMarked className="h-4.5 w-4.5" />
            </div>
            <span className="font-display text-lg font-extrabold tracking-tight text-slate-950 whitespace-nowrap">
              CAMP LIBRA
            </span>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden rounded-md p-1.5 text-slate-900 hover:bg-amber-300/70 transition-colors"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Campus Box */}
        <div className="rounded-lg bg-white/95 px-3 py-2 border border-amber-300/80 shadow-xs">
          <p className="text-xs font-semibold text-slate-900 truncate">
            USTP CDO Main Library
          </p>
          <p className="text-[11px] text-slate-600 truncate">
            Dept. of Information Technology
          </p>
        </div>

        {/* Primary Navigation */}
        <nav aria-label="Primary Sidebar Navigation" className="space-y-1 pt-1">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm transition-colors text-left focus-visible:outline-2 focus-visible:outline-slate-950 ${
                  isActive
                    ? 'bg-white text-slate-950 font-semibold shadow-xs'
                    : 'text-slate-900 font-medium hover:bg-amber-300/70'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="h-4 w-4 shrink-0 text-slate-800" />
                  <span className="truncate whitespace-nowrap">{item.label}</span>
                </span>
                {item.id === 'ledger' && overdueCount > 0 && (
                  <span className="px-1.5 py-0.5 text-[11px] font-semibold font-mono tabular-nums rounded bg-red-600 text-white shrink-0">
                    {overdueCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-amber-500/40 pt-3 space-y-1">
          {SECONDARY_NAV.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors text-left focus-visible:outline-2 focus-visible:outline-slate-950 ${
                  isActive
                    ? 'bg-white text-slate-950 font-semibold shadow-xs'
                    : 'text-slate-900 font-medium hover:bg-amber-300/70'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0 text-slate-800" />
                <span className="truncate whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Desk Operator Switcher */}
      <div className="p-4 border-t border-amber-500/40 bg-amber-300/35">
        <label
          htmlFor="active-staff-select"
          className="block text-[11px] font-semibold text-slate-800 mb-1.5"
        >
          Active Desk Staff
        </label>
        <div className="rounded-lg bg-white/90 border border-amber-400/70 p-2">
          <div className="flex items-center gap-2.5 mb-1.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-slate-900 text-amber-300 font-display text-xs font-bold">
              {activeStaff
                ? `${activeStaff.FirstName[0]}${activeStaff.LastName[0]}`
                : 'MC'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-950 truncate">
                {activeStaff
                  ? `${activeStaff.FirstName} ${activeStaff.LastName}`
                  : 'Maria Cruz'}
              </p>
              <p className="text-[11px] text-slate-600 truncate">
                {activeStaff
                  ? `${activeStaff.StaffID} · ${activeStaff.Position}`
                  : 'S001 · Librarian'}
              </p>
            </div>
          </div>
          <select
            id="active-staff-select"
            value={activeStaffId}
            onChange={(e) => onSelectStaff(e.target.value)}
            className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900"
          >
            {staffList.map((member) => (
              <option key={member.StaffID} value={member.StaffID}>
                {member.StaffID} — {member.FirstName} {member.LastName} (
                {member.Position})
              </option>
            ))}
          </select>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <div className="hidden lg:block shrink-0 h-screen sticky top-0 no-print">
        {sidebarContent}
      </div>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
