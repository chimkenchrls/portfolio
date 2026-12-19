// Browser, Node and Worker share one editable source of content.
type Content = typeof import('../assets/data.js');
export type Portfolio = Omit<Content, 'now' | 'projects'> & {
  now: { title: string; updated: string; items: { label: string; text: string }[] } | null;
  projects: Project[];
};
export type Project = Content['projects'][number];
export type Study = NonNullable<Project['caseStudy']>;
export type Chat = NonNullable<Project['chat']>;
export type ChatMessage = Chat['scenes'][number]['messages'][number] & { name?: string };
export interface DiagramNode { name: string; note?: string }
export interface Diagram { flow: DiagramNode[]; store?: DiagramNode; oneWay?: boolean }
export interface ContactFields { name: string; lastName: string; email: string; message: string }
export interface GuestEntry { id: number; name: string; message: string; createdAt: string }
export interface GuestPage { entries: GuestEntry[]; total: number; nextCursor: string | null }
export interface Contribution { date: string; level: number; count: number }
export interface Turn { role: string; text: string }
export interface Pose { direction: number; reaction: number | null }
export interface TerminalLine { text: string; kind?: string; label?: string; href?: string; jump?: string; copy?: string }
export type TerminalAction =
  | { type: 'game' | 'theme' }
  | { type: 'jump'; id: string }
  | { type: 'copy'; text: string }
  | { type: 'open'; href: string };
export interface TerminalContext {
  data?: Partial<Portfolio>;
  identity?: { name?: string; title?: string; location?: string; status?: string | null; bio?: string[] };
  now?: number;
  history?: string[];
}
export interface Hitbox { x: number; y?: number; w: number; h: number }
export type Rival = Portfolio['game'];
