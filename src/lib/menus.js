// Menus de navigation par rôle (barre du bas + « Plus »).
import {
  Calendar, Users, MessageCircle, LayoutDashboard, Menu,
  Heart, Radio, BarChart3, Settings, Archive, Folder,
  ListChecks, Compass, Home, User, ClipboardList, Trophy
} from 'lucide-react'

export const NAV_COACH_MAIN = [
  { path: '/calendrier', icon: Calendar,        label: 'Agenda' },
  { path: '/joueurs',    icon: Users,           label: 'Joueurs' },
  { path: '/messages',   icon: MessageCircle,   label: 'Messages' },
  { path: '/dashboard',  icon: LayoutDashboard, label: 'Dashboard' },
  { path: '/plus',       icon: Menu,            label: 'Plus' },
]
export const NAV_COACH_MORE = [
  { section: 'Suivi & analyse', items: [
    { path: '/rpe',      icon: Heart,     label: 'RPE équipe', cat: 'rose' },
    { path: '/footbar',  icon: Radio,     label: 'Footbar équipe', cat: 'orange' },
    { path: '/analyse',  icon: BarChart3, label: 'Analyse', cat: 'purple' },
    { path: '/championnat', icon: Trophy, label: 'Championnat', cat: 'gold' },
    { path: '/cpa',         icon: Compass, label: 'CPA', cat: 'cyan' },
  ]},
  { section: 'Club', items: [
    { path: '/staff',           icon: Settings,   label: 'Staff', cat: 'slate' },
    { path: '/ressources',      icon: Folder,     label: 'Ressources', cat: 'teal' },
    { path: '/sondages',        icon: ListChecks, label: 'Sondages', cat: 'amber' },
    { path: '/archive-saison',  icon: Archive,    label: 'Archiver saison', cat: 'slate' },
  ]},
]
export const NAV_STAFF_MAIN = [
  { path: '/calendrier', icon: Calendar,        label: 'Agenda' },
  { path: '/joueurs',    icon: Users,           label: 'Joueurs' },
  { path: '/messages',   icon: MessageCircle,   label: 'Messages' },
  { path: '/dashboard',  icon: LayoutDashboard, label: 'Dashboard' },
  { path: '/plus',       icon: Menu,            label: 'Plus' },
]
export const NAV_STAFF_MORE = [
  { section: 'Suivi & analyse', items: [
    { path: '/rpe',        icon: Heart,     label: 'RPE équipe', cat: 'rose' },
    { path: '/footbar',    icon: Radio,     label: 'Footbar équipe', cat: 'orange' },
    { path: '/analyse',    icon: BarChart3, label: 'Analyse', cat: 'purple' },
    { path: '/championnat', icon: Trophy, label: 'Championnat', cat: 'gold' },
    { path: '/cpa',         icon: Compass, label: 'CPA', cat: 'cyan' },
  ]},
  { section: 'Club', items: [
    { path: '/staff',      icon: Settings,   label: 'Staff', cat: 'slate' },
    { path: '/ressources', icon: Folder,     label: 'Ressources', cat: 'teal' },
    { path: '/sondages',   icon: ListChecks, label: 'Sondages', cat: 'amber' },
  ]},
]
export const NAV_JOUEUR_MAIN = [
  { path: '/mon-dashboard', icon: Home,          label: 'Accueil' },
  { path: '/calendrier',    icon: Calendar,      label: 'Agenda' },
  // Mon espace = Ma saison + Ma fiche (cf. OngletsEspace) ; `aussi` : pages où le bouton reste allumé.
  { path: '/mon-bilan',     icon: User,          label: 'Mon espace', aussi: ['/ma-fiche', '/mes-objectifs', '/mes-badges'] },
  { path: '/messages',      icon: MessageCircle, label: 'Messages' },
  { path: '/plus',          icon: Menu,          label: 'Plus' },
]
export const NAV_JOUEUR_MORE = [
  { section: null, items: [
    { path: '/ressources',  icon: Folder,         label: 'Ressources', cat: 'teal' },
    { path: '/mon-suivi',   icon: Heart,          label: 'Mon suivi (RPE)', cat: 'rose' },
    { path: '/championnat', icon: Trophy,         label: 'Championnat', cat: 'blue' },
    { path: '/staff',       icon: ClipboardList,  label: 'Staff', cat: 'slate' },
    { path: '/sondages',    icon: ListChecks,     label: 'Sondages', cat: 'amber' },
  ]},
]
