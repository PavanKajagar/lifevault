import React from 'react';
import {
  Archive,
  Award,
  Bell,
  BookOpenCheck,
  Briefcase,
  FileBadge2,
  FolderOpen,
  GraduationCap,
  HeartPulse,
  Home,
  Image,
  Landmark,
  LayoutDashboard,
  PenTool,
  Plane,
  Settings,
  ShieldCheck,
  Star,
  StickyNote,
  Users,
} from 'lucide-react';

export const VaultLogo: React.FC<{ className?: string }> = ({ className = 'h-8 w-8' }) => (
  <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
    <rect width="40" height="40" rx="11" fill="#0A192F" />
    <path
      d="M20 7L30 11.2V19.6C30 26.2 25.7 31.1 20 33C14.3 31.1 10 26.2 10 19.6V11.2L20 7Z"
      stroke="#14B8A6"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <circle cx="20" cy="19.2" r="3.2" fill="#14B8A6" />
    <path d="M20 22.4V26.2" stroke="#14B8A6" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  FolderOpen,
  GraduationCap,
  ShieldCheck,
  HeartPulse,
  Users,
  Plane,
  BookOpenCheck,
  Landmark,
  Briefcase,
  Home,
  Image,
  PenTool,
  Award,
  StickyNote,
  Bell,
  Star,
  Archive,
  Settings,
  FileBadge2,
};

export const NavIcon: React.FC<{ name: string; className?: string }> = ({
  name,
  className = 'h-4 w-4',
}) => {
  const Icon = ICON_MAP[name] || FolderOpen;
  return <Icon className={className} />;
};
