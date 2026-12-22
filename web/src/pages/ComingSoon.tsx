/* Sections that arrive in later phases: each says what it will do and when. */
import {BarChart3, BookOpen, Globe2, Inbox, Send} from 'lucide-react';
import type {ReactNode} from 'react';
import {Badge, Card, EmptyState, PageHeader} from '../ui';

const pages: Record<string, {title: string; icon: ReactNode; phase: number; lead: string; points: string[]}> = {
  inbox: {title: 'Inbox', icon: <Inbox size={22} />, phase: 3, lead: 'One inbox for all your Gmail accounts.', points: ['Needs reply, campaign replies, sent, scheduled and bounces in one place', 'Reply from the right account, in the same thread', 'Assign conversations, add notes, insert snippets']},
  campaigns: {title: 'Campaigns', icon: <Send size={22} />, phase: 1, lead: 'Personalised outreach spread across all your accounts.', points: ['Create, schedule, pause, resume and duplicate campaigns', 'Automatic rotation across accounts within each daily cap', 'Follow-ups in the same thread, stopped when someone replies (Phase 2)']},
  library: {title: 'Library', icon: <BookOpen size={22} />, phase: 4, lead: 'Templates, follow-up sequences and reply snippets.', points: ['Folders and tags per client or niche', 'Variables, conditions and variations', 'Reply-rate per template']},
  sites: {title: 'Sites & deals', icon: <Globe2 size={22} />, phase: 6, lead: 'Every site you\'ve contacted, from any account.', points: ['Deal stages from contacted to live and paid', 'Prices, links and notes per site', 'Live link checker and do-not-contact list']},
  reports: {title: 'Reports', icon: <BarChart3 size={22} />, phase: 6, lead: 'What was sent, what got replies, and what\'s next.', points: ['Campaign, follow-up step, account and client reports', 'Bounces and deliverability health', 'Exports for clients']}
};

export function ComingSoon({page}: {page: keyof typeof pages}) {
  const p = pages[page];
  return (
    <>
      <PageHeader title={p.title} actions={<Badge tone="blue">Arrives in Phase {p.phase}</Badge>} />
      <Card>
        <EmptyState icon={p.icon} title={p.lead}>
          <ul className="text-left inline-block mt-3 mb-0 pl-5 grid gap-1">{p.points.map(x => <li key={x}>{x}</li>)}</ul>
        </EmptyState>
      </Card>
    </>
  );
}
