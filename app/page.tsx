'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import parseLLMJson from '@/lib/jsonParser'
import { listSchedules, pauseSchedule, resumeSchedule, getScheduleLogs, cronToHuman } from '@/lib/scheduler'
import type { Schedule, ExecutionLog } from '@/lib/scheduler'

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Switch } from '@/components/ui/switch'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'

import {
  RiDashboardLine,
  RiTaskLine,
  RiFileChartLine,
  RiSettingsLine,
  RiGitBranchLine,
  RiRefreshLine,
  RiTimeLine,
  RiMailLine,
  RiAlertLine,
  RiStarLine,
  RiCheckboxLine,
  RiAddLine,
  RiDeleteBinLine,
  RiArrowRightLine,
  RiGithubLine,
  RiCalendarLine,
  RiFilterLine,
  RiSortAsc,
  RiLoader4Line,
  RiInformationLine,
  RiCheckLine,
  RiCloseLine,
  RiArrowDownSLine,
  RiArrowUpSLine,
  RiExternalLinkLine,
  RiCodeSSlashLine,
  RiUserLine,
  RiFlag2Line,
  RiSendPlaneLine,
  RiHistoryLine,
  RiSaveLine,
} from 'react-icons/ri'

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
const GITHUB_MONITOR_AGENT_ID = '6999e2d5793564beb34c23ec'
const DAILY_DIGEST_AGENT_ID = '6999e2d6766eae71f9d24870'
const WEEKLY_REPORT_AGENT_ID = '6999e2d7324628f3ee066fd0'

const DAILY_SCHEDULE_ID = '6999e2e2399dfadeac37f9a8'
const WEEKLY_SCHEDULE_ID = '6999e2e3399dfadeac37f9a9'

// ---------------------------------------------------------------------------
// Interfaces
// ---------------------------------------------------------------------------
interface TaskItem {
  id: string
  title: string
  repo: string
  type: string
  priority: string
  assignee: string
  deadline: string
  days_remaining: number
  milestone: string
  state: string
  url: string
}

interface MilestoneItem {
  name: string
  repo: string
  due_date: string
  open_issues: number
  closed_issues: number
  progress_percent: number
}

interface PullRequestItem {
  id: string
  title: string
  repo: string
  author: string
  state: string
  created_at: string
  url: string
}

interface SummaryData {
  total_tasks: number
  critical_count: number
  high_count: number
  medium_count: number
  low_count: number
  open_prs: number
  milestones_due_this_week: number
  last_synced: string
}

interface DigestData {
  digest_date: string
  email_sent: boolean
  recipient: string
  subject: string
  sections: {
    overdue_tasks: Array<{ title: string; repo: string; days_overdue: number; priority: string }>
    due_today: Array<{ title: string; repo: string; priority: string }>
    upcoming_this_week: Array<{ title: string; repo: string; deadline: string; days_remaining: number; priority: string }>
    blockers: Array<{ title: string; repo: string; description: string }>
  }
  total_items_covered: number
}

interface WeeklyReportData {
  report_date: string
  week_range: string
  email_sent: boolean
  recipient: string
  subject: string
  metrics: {
    tasks_opened: number
    tasks_closed: number
    prs_merged: number
    prs_opened: number
    completion_rate: number
    priority_distribution: { critical: number; high: number; medium: number; low: number }
  }
  milestone_progress: Array<{ name: string; repo: string; progress_percent: number; tasks_remaining: number; due_date: string }>
  highlights: string[]
  recommendations: string[]
}

// ---------------------------------------------------------------------------
// Sample Data
// ---------------------------------------------------------------------------
const SAMPLE_TASKS: TaskItem[] = [
  { id: '1', title: 'Fix OAuth callback loop', repo: 'startup-app/frontend', type: 'bug', priority: 'critical', assignee: 'alex', deadline: '2026-02-22', days_remaining: 1, milestone: 'MVP Launch', state: 'open', url: 'https://github.com/startup-app/frontend/issues/42' },
  { id: '2', title: 'Implement Stripe checkout flow', repo: 'startup-app/backend', type: 'feature', priority: 'high', assignee: 'jordan', deadline: '2026-02-25', days_remaining: 4, milestone: 'MVP Launch', state: 'open', url: 'https://github.com/startup-app/backend/issues/18' },
  { id: '3', title: 'Add user onboarding tour', repo: 'startup-app/frontend', type: 'feature', priority: 'medium', assignee: 'alex', deadline: '2026-02-28', days_remaining: 7, milestone: 'MVP Launch', state: 'open', url: 'https://github.com/startup-app/frontend/issues/55' },
  { id: '4', title: 'Write API documentation', repo: 'startup-app/backend', type: 'task', priority: 'low', assignee: 'taylor', deadline: '2026-03-05', days_remaining: 12, milestone: 'Post-Launch', state: 'open', url: 'https://github.com/startup-app/backend/issues/30' },
  { id: '5', title: 'Database migration for v2 schema', repo: 'startup-app/backend', type: 'task', priority: 'high', assignee: 'jordan', deadline: '2026-02-24', days_remaining: 3, milestone: 'MVP Launch', state: 'open', url: 'https://github.com/startup-app/backend/issues/22' },
  { id: '6', title: 'Mobile responsive layout fixes', repo: 'startup-app/frontend', type: 'bug', priority: 'medium', assignee: 'taylor', deadline: '2026-03-01', days_remaining: 8, milestone: 'MVP Launch', state: 'open', url: 'https://github.com/startup-app/frontend/issues/60' },
]

const SAMPLE_MILESTONES: MilestoneItem[] = [
  { name: 'MVP Launch', repo: 'startup-app/frontend', due_date: '2026-03-01', open_issues: 8, closed_issues: 15, progress_percent: 65 },
  { name: 'MVP Launch', repo: 'startup-app/backend', due_date: '2026-03-01', open_issues: 5, closed_issues: 12, progress_percent: 71 },
  { name: 'Post-Launch', repo: 'startup-app/backend', due_date: '2026-04-01', open_issues: 10, closed_issues: 2, progress_percent: 17 },
]

const SAMPLE_PRS: PullRequestItem[] = [
  { id: 'pr-1', title: 'feat: add payment processing module', repo: 'startup-app/backend', author: 'jordan', state: 'open', created_at: '2026-02-20', url: 'https://github.com/startup-app/backend/pull/19' },
  { id: 'pr-2', title: 'fix: resolve auth token refresh', repo: 'startup-app/frontend', author: 'alex', state: 'open', created_at: '2026-02-19', url: 'https://github.com/startup-app/frontend/pull/43' },
  { id: 'pr-3', title: 'chore: update dependencies', repo: 'startup-app/frontend', author: 'taylor', state: 'merged', created_at: '2026-02-18', url: 'https://github.com/startup-app/frontend/pull/41' },
]

const SAMPLE_SUMMARY: SummaryData = {
  total_tasks: 6, critical_count: 1, high_count: 2, medium_count: 2, low_count: 1, open_prs: 2, milestones_due_this_week: 0, last_synced: '2026-02-21T10:30:00Z'
}

const SAMPLE_DIGEST: DigestData = {
  digest_date: '2026-02-21', email_sent: true, recipient: 'founder@startup.io', subject: 'DevTrack Daily Digest - Feb 21',
  sections: {
    overdue_tasks: [{ title: 'Fix OAuth callback loop', repo: 'startup-app/frontend', days_overdue: 0, priority: 'critical' }],
    due_today: [{ title: 'Fix OAuth callback loop', repo: 'startup-app/frontend', priority: 'critical' }],
    upcoming_this_week: [
      { title: 'Database migration for v2 schema', repo: 'startup-app/backend', deadline: '2026-02-24', days_remaining: 3, priority: 'high' },
      { title: 'Implement Stripe checkout flow', repo: 'startup-app/backend', deadline: '2026-02-25', days_remaining: 4, priority: 'high' },
    ],
    blockers: [{ title: 'OAuth issue blocks testing', repo: 'startup-app/frontend', description: 'Auth callback loop prevents QA from testing payment flow' }],
  },
  total_items_covered: 4,
}

const SAMPLE_WEEKLY: WeeklyReportData = {
  report_date: '2026-02-21', week_range: 'Feb 17 - Feb 21, 2026', email_sent: true, recipient: 'founder@startup.io', subject: 'DevTrack Weekly Report - Week of Feb 17',
  metrics: { tasks_opened: 4, tasks_closed: 7, prs_merged: 3, prs_opened: 5, completion_rate: 63, priority_distribution: { critical: 1, high: 2, medium: 2, low: 1 } },
  milestone_progress: [
    { name: 'MVP Launch', repo: 'startup-app/frontend', progress_percent: 65, tasks_remaining: 8, due_date: '2026-03-01' },
    { name: 'MVP Launch', repo: 'startup-app/backend', progress_percent: 71, tasks_remaining: 5, due_date: '2026-03-01' },
  ],
  highlights: ['Closed 7 tasks this week (+40% vs last week)', 'Payment module PR ready for review', 'Backend API coverage at 82%'],
  recommendations: ['Prioritize OAuth fix - blocks 3 downstream tasks', 'Schedule code review session for payment PR', 'Consider splitting database migration into smaller PRs'],
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) => i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part)
}

function priorityColor(priority: string): string {
  switch (priority?.toLowerCase()) {
    case 'critical': return 'bg-destructive text-destructive-foreground'
    case 'high': return 'bg-[hsl(31,100%,65%)] text-[hsl(231,18%,10%)]'
    case 'medium': return 'bg-primary text-primary-foreground'
    case 'low': return 'bg-accent text-accent-foreground'
    default: return 'bg-muted text-muted-foreground'
  }
}

function priorityBorderColor(priority: string): string {
  switch (priority?.toLowerCase()) {
    case 'critical': return 'border-l-destructive'
    case 'high': return 'border-l-[hsl(31,100%,65%)]'
    case 'medium': return 'border-l-primary'
    case 'low': return 'border-l-accent'
    default: return 'border-l-muted'
  }
}

function typeIcon(type: string) {
  switch (type?.toLowerCase()) {
    case 'bug': return <RiAlertLine className="w-4 h-4 text-destructive" />
    case 'feature': return <RiStarLine className="w-4 h-4 text-[hsl(31,100%,65%)]" />
    case 'task': return <RiCheckboxLine className="w-4 h-4 text-primary" />
    default: return <RiTaskLine className="w-4 h-4 text-muted-foreground" />
  }
}

function formatDate(dateStr: string | undefined | null): string {
  if (!dateStr) return 'N/A'
  try {
    return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  } catch {
    return dateStr
  }
}

function formatDateTime(dateStr: string | undefined | null): string {
  if (!dateStr) return 'N/A'
  try {
    return new Date(dateStr).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
  } catch {
    return dateStr
  }
}

// ---------------------------------------------------------------------------
// ErrorBoundary
// ---------------------------------------------------------------------------
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">Try again</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ---------------------------------------------------------------------------
// Sub-Components
// ---------------------------------------------------------------------------

function StatCard({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: number | string; color: string }) {
  return (
    <Card className="border-none shadow-xl bg-card">
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{label}</p>
            <p className="text-3xl font-bold mt-1">{value}</p>
          </div>
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${color}`}>
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function TaskCard({ task }: { task: TaskItem }) {
  const deadlineUrgent = (task.days_remaining ?? 99) <= 2
  return (
    <Card className={`border-l-4 ${priorityBorderColor(task.priority)} border-t-0 border-r-0 border-b-0 shadow-lg bg-card hover:shadow-xl transition-all duration-200`}>
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {typeIcon(task.type)}
            <span className="text-sm font-semibold truncate">{task.title ?? 'Untitled'}</span>
          </div>
          {task.url && (
            <a href={task.url} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary shrink-0">
              <RiExternalLinkLine className="w-4 h-4" />
            </a>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary" className="text-xs font-mono">{task.repo ?? ''}</Badge>
          {task.milestone && <Badge variant="outline" className="text-xs">{task.milestone}</Badge>}
        </div>
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <div className="flex items-center gap-1">
            <RiUserLine className="w-3 h-3" />
            <span>{task.assignee ?? 'Unassigned'}</span>
          </div>
          <div className={`flex items-center gap-1 ${deadlineUrgent ? 'text-destructive font-semibold' : ''}`}>
            <RiTimeLine className="w-3 h-3" />
            <span>{task.days_remaining != null ? `${task.days_remaining}d left` : 'No deadline'}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function MilestoneBar({ milestone }: { milestone: MilestoneItem }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <RiFlag2Line className="w-4 h-4 text-primary" />
          <span className="text-sm font-semibold">{milestone.name ?? ''}</span>
          <Badge variant="secondary" className="text-xs font-mono">{milestone.repo ?? ''}</Badge>
        </div>
        <span className="text-xs text-muted-foreground">Due: {formatDate(milestone.due_date)}</span>
      </div>
      <div className="flex items-center gap-3">
        <Progress value={milestone.progress_percent ?? 0} className="flex-1 h-2" />
        <span className="text-xs font-semibold text-primary w-10 text-right">{milestone.progress_percent ?? 0}%</span>
      </div>
      <div className="flex gap-4 text-xs text-muted-foreground">
        <span>{milestone.closed_issues ?? 0} closed</span>
        <span>{milestone.open_issues ?? 0} open</span>
      </div>
    </div>
  )
}

function PrRow({ pr }: { pr: PullRequestItem }) {
  return (
    <div className="flex items-center justify-between p-3 rounded-xl bg-secondary/50 hover:bg-secondary transition-colors">
      <div className="flex items-center gap-3 min-w-0">
        <RiGitBranchLine className="w-4 h-4 text-primary shrink-0" />
        <div className="min-w-0">
          <p className="text-sm font-medium truncate">{pr.title ?? ''}</p>
          <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
            <span className="font-mono">{pr.repo ?? ''}</span>
            <span>by {pr.author ?? 'unknown'}</span>
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <Badge variant={pr.state === 'merged' ? 'default' : 'outline'} className="text-xs">
          {pr.state ?? 'unknown'}
        </Badge>
        {pr.url && (
          <a href={pr.url} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary">
            <RiExternalLinkLine className="w-4 h-4" />
          </a>
        )}
      </div>
    </div>
  )
}

function LoadingSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map(i => (
          <Card key={i} className="border-none shadow-xl bg-card">
            <CardContent className="p-5 space-y-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-16" />
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-none shadow-xl bg-card"><CardContent className="p-6 space-y-4"><Skeleton className="h-6 w-40" /><Skeleton className="h-32 w-full" /></CardContent></Card>
        <Card className="border-none shadow-xl bg-card"><CardContent className="p-6 space-y-4"><Skeleton className="h-6 w-40" /><Skeleton className="h-32 w-full" /></CardContent></Card>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Dashboard Screen
// ---------------------------------------------------------------------------
function DashboardScreen({
  tasks, milestones, pullRequests, summary, loading, syncing, onSync, statusMsg, repos, sampleMode
}: {
  tasks: TaskItem[]; milestones: MilestoneItem[]; pullRequests: PullRequestItem[]; summary: SummaryData | null
  loading: boolean; syncing: boolean; onSync: () => void; statusMsg: string; repos: string[]; sampleMode: boolean
}) {
  if (loading) return <LoadingSkeleton />

  const noRepos = repos.length === 0 && !sampleMode
  if (noRepos && tasks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <div className="w-20 h-20 rounded-2xl bg-secondary flex items-center justify-center mb-6">
          <RiGithubLine className="w-10 h-10 text-muted-foreground" />
        </div>
        <h3 className="text-xl font-semibold mb-2">No Repositories Configured</h3>
        <p className="text-muted-foreground text-sm text-center max-w-md mb-6">
          Head over to Settings to add your GitHub repositories, then come back here to sync and track your projects.
        </p>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <RiArrowRightLine className="w-4 h-4" />
          <span>Go to Settings to get started</span>
        </div>
      </div>
    )
  }

  const safeSummary = summary ?? { total_tasks: 0, critical_count: 0, high_count: 0, medium_count: 0, low_count: 0, open_prs: 0, milestones_due_this_week: 0, last_synced: '' }
  const upcomingTasks = [...tasks].filter(t => (t.days_remaining ?? 99) <= 7).sort((a, b) => (a.days_remaining ?? 99) - (b.days_remaining ?? 99)).slice(0, 5)
  const totalPri = safeSummary.critical_count + safeSummary.high_count + safeSummary.medium_count + safeSummary.low_count
  const priorityBars = [
    { label: 'Critical', count: safeSummary.critical_count, color: 'bg-destructive' },
    { label: 'High', count: safeSummary.high_count, color: 'bg-[hsl(31,100%,65%)]' },
    { label: 'Medium', count: safeSummary.medium_count, color: 'bg-primary' },
    { label: 'Low', count: safeSummary.low_count, color: 'bg-accent' },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Dashboard</h2>
          <p className="text-sm text-muted-foreground">At-a-glance project health overview</p>
        </div>
        <div className="flex items-center gap-3">
          {safeSummary.last_synced && (
            <span className="text-xs text-muted-foreground flex items-center gap-1">
              <RiTimeLine className="w-3 h-3" /> Last synced: {formatDateTime(safeSummary.last_synced)}
            </span>
          )}
          <Button onClick={onSync} disabled={syncing} className="gap-2 shadow-lg">
            {syncing ? <RiLoader4Line className="w-4 h-4 animate-spin" /> : <RiRefreshLine className="w-4 h-4" />}
            {syncing ? 'Syncing...' : 'Sync & Categorize'}
          </Button>
        </div>
      </div>

      {statusMsg && (
        <div className="flex items-center gap-2 text-sm p-3 rounded-xl bg-secondary/50">
          <RiInformationLine className="w-4 h-4 text-primary shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={<RiTaskLine className="w-6 h-6 text-primary-foreground" />} label="Total Tasks" value={safeSummary.total_tasks} color="bg-primary" />
        <StatCard icon={<RiAlertLine className="w-6 h-6 text-destructive-foreground" />} label="Critical Items" value={safeSummary.critical_count} color="bg-destructive" />
        <StatCard icon={<RiFlag2Line className="w-6 h-6 text-accent-foreground" />} label="Milestones Due" value={safeSummary.milestones_due_this_week} color="bg-accent" />
        <StatCard icon={<RiGitBranchLine className="w-6 h-6 text-[hsl(231,18%,10%)]" />} label="Open PRs" value={safeSummary.open_prs} color="bg-[hsl(191,97%,70%)]" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-none shadow-xl bg-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <RiFlag2Line className="w-5 h-5 text-primary" />
              Priority Distribution
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {totalPri === 0 ? (
              <p className="text-sm text-muted-foreground">No tasks synced yet.</p>
            ) : (
              priorityBars.map(b => (
                <div key={b.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">{b.label}</span>
                    <span className="text-muted-foreground">{b.count}</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-secondary overflow-hidden">
                    <div className={`h-full rounded-full ${b.color} transition-all duration-500`} style={{ width: `${totalPri > 0 ? (b.count / totalPri) * 100 : 0}%` }} />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="border-none shadow-xl bg-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <RiCalendarLine className="w-5 h-5 text-[hsl(31,100%,65%)]" />
              Upcoming Deadlines
            </CardTitle>
          </CardHeader>
          <CardContent>
            {upcomingTasks.length === 0 ? (
              <p className="text-sm text-muted-foreground">No upcoming deadlines in the next 7 days.</p>
            ) : (
              <ScrollArea className="h-52">
                <div className="space-y-3 pr-2">
                  {upcomingTasks.map(t => (
                    <div key={t.id} className="flex items-center justify-between p-3 rounded-xl bg-secondary/50">
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{t.title}</p>
                        <p className="text-xs text-muted-foreground font-mono">{t.repo}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge className={`${priorityColor(t.priority)} text-xs`}>{t.priority}</Badge>
                        <span className={`text-xs font-semibold ${(t.days_remaining ?? 99) <= 2 ? 'text-destructive' : 'text-muted-foreground'}`}>{t.days_remaining}d</span>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="border-none shadow-xl bg-card">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <RiGitBranchLine className="w-5 h-5 text-[hsl(191,97%,70%)]" />
            Recent Pull Requests
          </CardTitle>
        </CardHeader>
        <CardContent>
          {pullRequests.length === 0 ? (
            <p className="text-sm text-muted-foreground">No pull requests synced yet.</p>
          ) : (
            <div className="space-y-2">
              {pullRequests.slice(0, 5).map(pr => <PrRow key={pr.id} pr={pr} />)}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Task Board Screen
// ---------------------------------------------------------------------------
function TaskBoardScreen({
  tasks, milestones, loading, syncing, onSync, sampleMode
}: {
  tasks: TaskItem[]; milestones: MilestoneItem[]; loading: boolean; syncing: boolean; onSync: () => void; sampleMode: boolean
}) {
  const [filterRepo, setFilterRepo] = useState<string>('')
  const [filterAssignee, setFilterAssignee] = useState<string>('')
  const [filterType, setFilterType] = useState<string>('')
  const [sortBy, setSortBy] = useState<'deadline' | 'repo'>('deadline')

  const repos = Array.from(new Set(tasks.map(t => t.repo).filter(Boolean)))
  const assignees = Array.from(new Set(tasks.map(t => t.assignee).filter(Boolean)))
  const types = Array.from(new Set(tasks.map(t => t.type).filter(Boolean)))

  let filteredTasks = [...tasks]
  if (filterRepo) filteredTasks = filteredTasks.filter(t => t.repo === filterRepo)
  if (filterAssignee) filteredTasks = filteredTasks.filter(t => t.assignee === filterAssignee)
  if (filterType) filteredTasks = filteredTasks.filter(t => t.type === filterType)

  filteredTasks.sort((a, b) => {
    if (sortBy === 'deadline') return (a.days_remaining ?? 999) - (b.days_remaining ?? 999)
    return (a.repo ?? '').localeCompare(b.repo ?? '')
  })

  const columns: { label: string; priority: string; color: string; borderColor: string }[] = [
    { label: 'Critical', priority: 'critical', color: 'bg-destructive', borderColor: 'border-destructive' },
    { label: 'High', priority: 'high', color: 'bg-[hsl(31,100%,65%)]', borderColor: 'border-[hsl(31,100%,65%)]' },
    { label: 'Medium', priority: 'medium', color: 'bg-primary', borderColor: 'border-primary' },
    { label: 'Low', priority: 'low', color: 'bg-accent', borderColor: 'border-accent' },
  ]

  if (loading) return <LoadingSkeleton />

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Task Board</h2>
          <p className="text-sm text-muted-foreground">Prioritized Kanban view of all issues</p>
        </div>
        {tasks.length === 0 && (
          <Button onClick={onSync} disabled={syncing} className="gap-2 shadow-lg">
            {syncing ? <RiLoader4Line className="w-4 h-4 animate-spin" /> : <RiRefreshLine className="w-4 h-4" />}
            Sync Tasks
          </Button>
        )}
      </div>

      {tasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20">
          <div className="w-20 h-20 rounded-2xl bg-secondary flex items-center justify-center mb-6">
            <RiTaskLine className="w-10 h-10 text-muted-foreground" />
          </div>
          <h3 className="text-xl font-semibold mb-2">No Tasks Synced Yet</h3>
          <p className="text-muted-foreground text-sm text-center max-w-md">
            Click the Sync button above or go to the Dashboard to sync your GitHub repositories.
          </p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3 p-4 rounded-xl bg-card shadow-lg">
            <RiFilterLine className="w-4 h-4 text-muted-foreground" />
            <select value={filterRepo} onChange={e => setFilterRepo(e.target.value)} className="text-xs bg-secondary text-foreground rounded-lg px-3 py-2 border-none outline-none cursor-pointer">
              <option value="">All Repos</option>
              {repos.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
            <select value={filterAssignee} onChange={e => setFilterAssignee(e.target.value)} className="text-xs bg-secondary text-foreground rounded-lg px-3 py-2 border-none outline-none cursor-pointer">
              <option value="">All Assignees</option>
              {assignees.map(a => <option key={a} value={a}>{a}</option>)}
            </select>
            <select value={filterType} onChange={e => setFilterType(e.target.value)} className="text-xs bg-secondary text-foreground rounded-lg px-3 py-2 border-none outline-none cursor-pointer">
              <option value="">All Types</option>
              {types.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
            <Separator orientation="vertical" className="h-6" />
            <button onClick={() => setSortBy(sortBy === 'deadline' ? 'repo' : 'deadline')} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors">
              <RiSortAsc className="w-4 h-4" />
              Sort: {sortBy === 'deadline' ? 'Deadline' : 'Repository'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {columns.map(col => {
              const colTasks = filteredTasks.filter(t => t.priority?.toLowerCase() === col.priority)
              return (
                <div key={col.priority} className="space-y-3">
                  <div className={`flex items-center justify-between p-3 rounded-xl bg-card shadow-lg border-t-2 ${col.borderColor}`}>
                    <span className="text-sm font-semibold">{col.label}</span>
                    <Badge className={`${col.color} text-xs ${col.priority === 'high' || col.priority === 'low' ? 'text-[hsl(231,18%,10%)]' : ''}`}>{colTasks.length}</Badge>
                  </div>
                  <ScrollArea className="h-[calc(100vh-380px)]">
                    <div className="space-y-3 pr-1">
                      {colTasks.length === 0 ? (
                        <p className="text-xs text-muted-foreground text-center py-8">No {col.label.toLowerCase()} tasks</p>
                      ) : (
                        colTasks.map(task => <TaskCard key={task.id} task={task} />)
                      )}
                    </div>
                  </ScrollArea>
                </div>
              )
            })}
          </div>

          {milestones.length > 0 && (
            <Card className="border-none shadow-xl bg-card">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <RiFlag2Line className="w-5 h-5 text-primary" />
                  Milestone Progress
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                {milestones.map((m, i) => <MilestoneBar key={`${m.name}-${m.repo}-${i}`} milestone={m} />)}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Reports Screen
// ---------------------------------------------------------------------------
function ReportsScreen({
  tasks, email, digests, weeklyReports, onAddDigest, onAddWeekly, activeAgent
}: {
  tasks: TaskItem[]; email: string; digests: DigestData[]; weeklyReports: WeeklyReportData[]
  onAddDigest: (d: DigestData) => void; onAddWeekly: (w: WeeklyReportData) => void; activeAgent: string | null
}) {
  const [sendingDigest, setSendingDigest] = useState(false)
  const [sendingWeekly, setSendingWeekly] = useState(false)
  const [statusMsg, setStatusMsg] = useState('')
  const [expandedDigest, setExpandedDigest] = useState<number | null>(null)
  const [expandedWeekly, setExpandedWeekly] = useState<number | null>(null)

  const handleSendDigest = async () => {
    if (!email) { setStatusMsg('Please set your email in Settings first.'); return }
    setSendingDigest(true)
    setStatusMsg('')
    try {
      const taskSummary = tasks.length > 0
        ? `Current tasks: ${tasks.map(t => `${t.title} (${t.priority}, ${t.days_remaining}d remaining, repo: ${t.repo})`).join('; ')}`
        : 'No tasks currently synced.'
      const message = `Generate a daily digest email and send it to ${email}. ${taskSummary}`
      const result = await callAIAgent(message, DAILY_DIGEST_AGENT_ID)
      if (result.success) {
        const parsed = parseLLMJson(result?.response?.result)
        if (parsed && !parsed.error) {
          onAddDigest(parsed as DigestData)
          setStatusMsg('Daily digest sent successfully!')
        } else {
          setStatusMsg('Digest generated but response could not be parsed.')
        }
      } else {
        setStatusMsg(`Failed to send digest: ${result?.error ?? 'Unknown error'}`)
      }
    } catch (e) {
      setStatusMsg('An error occurred sending the digest.')
    } finally {
      setSendingDigest(false)
    }
  }

  const handleSendWeekly = async () => {
    if (!email) { setStatusMsg('Please set your email in Settings first.'); return }
    setSendingWeekly(true)
    setStatusMsg('')
    try {
      const taskSummary = tasks.length > 0
        ? `Current tasks: ${tasks.map(t => `${t.title} (${t.priority}, ${t.days_remaining}d remaining, repo: ${t.repo}, state: ${t.state})`).join('; ')}`
        : 'No tasks currently synced.'
      const message = `Generate a weekly progress report and send it to ${email}. ${taskSummary}`
      const result = await callAIAgent(message, WEEKLY_REPORT_AGENT_ID)
      if (result.success) {
        const parsed = parseLLMJson(result?.response?.result)
        if (parsed && !parsed.error) {
          onAddWeekly(parsed as WeeklyReportData)
          setStatusMsg('Weekly report sent successfully!')
        } else {
          setStatusMsg('Report generated but response could not be parsed.')
        }
      } else {
        setStatusMsg(`Failed to send report: ${result?.error ?? 'Unknown error'}`)
      }
    } catch (e) {
      setStatusMsg('An error occurred sending the report.')
    } finally {
      setSendingWeekly(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Reports</h2>
        <p className="text-sm text-muted-foreground">Generate and view daily digests and weekly reports</p>
      </div>

      {statusMsg && (
        <div className="flex items-center gap-2 text-sm p-3 rounded-xl bg-secondary/50">
          <RiInformationLine className="w-4 h-4 text-primary shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="border-none shadow-xl bg-card">
          <CardContent className="p-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[hsl(31,100%,65%)] flex items-center justify-center">
                <RiMailLine className="w-5 h-5 text-[hsl(231,18%,10%)]" />
              </div>
              <div>
                <p className="text-sm font-semibold">Daily Digest</p>
                <p className="text-xs text-muted-foreground">Overdue, due today, and blockers</p>
              </div>
            </div>
            <Button onClick={handleSendDigest} disabled={sendingDigest} size="sm" className="gap-2 shadow-lg">
              {sendingDigest ? <RiLoader4Line className="w-4 h-4 animate-spin" /> : <RiSendPlaneLine className="w-4 h-4" />}
              {sendingDigest ? 'Sending...' : 'Send Now'}
            </Button>
          </CardContent>
        </Card>

        <Card className="border-none shadow-xl bg-card">
          <CardContent className="p-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[hsl(191,97%,70%)] flex items-center justify-center">
                <RiFileChartLine className="w-5 h-5 text-[hsl(231,18%,10%)]" />
              </div>
              <div>
                <p className="text-sm font-semibold">Weekly Report</p>
                <p className="text-xs text-muted-foreground">Metrics, milestones, and recommendations</p>
              </div>
            </div>
            <Button onClick={handleSendWeekly} disabled={sendingWeekly} size="sm" className="gap-2 shadow-lg">
              {sendingWeekly ? <RiLoader4Line className="w-4 h-4 animate-spin" /> : <RiSendPlaneLine className="w-4 h-4" />}
              {sendingWeekly ? 'Sending...' : 'Send Now'}
            </Button>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="digests" className="w-full">
        <TabsList className="bg-secondary">
          <TabsTrigger value="digests" className="gap-1"><RiMailLine className="w-4 h-4" />Daily Digests</TabsTrigger>
          <TabsTrigger value="weekly" className="gap-1"><RiFileChartLine className="w-4 h-4" />Weekly Reports</TabsTrigger>
        </TabsList>

        <TabsContent value="digests" className="mt-4 space-y-3">
          {digests.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16">
              <RiMailLine className="w-10 h-10 text-muted-foreground mb-3" />
              <p className="text-muted-foreground text-sm">No digests generated yet. Click "Send Now" above to create one.</p>
            </div>
          ) : (
            digests.map((d, idx) => {
              const overdue = Array.isArray(d?.sections?.overdue_tasks) ? d.sections.overdue_tasks : []
              const dueToday = Array.isArray(d?.sections?.due_today) ? d.sections.due_today : []
              const upcoming = Array.isArray(d?.sections?.upcoming_this_week) ? d.sections.upcoming_this_week : []
              const blockers = Array.isArray(d?.sections?.blockers) ? d.sections.blockers : []
              const isExpanded = expandedDigest === idx
              return (
                <Card key={idx} className="border-none shadow-lg bg-card">
                  <CardContent className="p-5">
                    <button onClick={() => setExpandedDigest(isExpanded ? null : idx)} className="w-full flex items-center justify-between text-left">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-[hsl(31,100%,65%)]/20 flex items-center justify-center">
                          <RiMailLine className="w-4 h-4 text-[hsl(31,100%,65%)]" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold">{d?.subject ?? 'Daily Digest'}</p>
                          <p className="text-xs text-muted-foreground">{formatDate(d?.digest_date)} - {d?.total_items_covered ?? 0} items covered</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {d?.email_sent && <Badge variant="outline" className="text-xs gap-1"><RiCheckLine className="w-3 h-3" />Sent</Badge>}
                        {isExpanded ? <RiArrowUpSLine className="w-5 h-5 text-muted-foreground" /> : <RiArrowDownSLine className="w-5 h-5 text-muted-foreground" />}
                      </div>
                    </button>
                    {isExpanded && (
                      <div className="mt-4 space-y-4 border-t border-border pt-4">
                        {d?.recipient && <p className="text-xs text-muted-foreground">Sent to: {d.recipient}</p>}
                        {overdue.length > 0 && (
                          <div>
                            <p className="text-xs font-semibold text-destructive uppercase tracking-wide mb-2">Overdue Tasks</p>
                            {overdue.map((t, ti) => (
                              <div key={ti} className="flex items-center justify-between p-2 rounded-lg bg-destructive/10 mb-1">
                                <span className="text-sm">{t?.title ?? ''}</span>
                                <div className="flex items-center gap-2">
                                  <Badge variant="secondary" className="text-xs font-mono">{t?.repo ?? ''}</Badge>
                                  <span className="text-xs text-destructive font-semibold">{t?.days_overdue ?? 0}d overdue</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                        {dueToday.length > 0 && (
                          <div>
                            <p className="text-xs font-semibold text-[hsl(31,100%,65%)] uppercase tracking-wide mb-2">Due Today</p>
                            {dueToday.map((t, ti) => (
                              <div key={ti} className="flex items-center justify-between p-2 rounded-lg bg-secondary/50 mb-1">
                                <span className="text-sm">{t?.title ?? ''}</span>
                                <Badge className={`${priorityColor(t?.priority ?? '')} text-xs`}>{t?.priority ?? ''}</Badge>
                              </div>
                            ))}
                          </div>
                        )}
                        {upcoming.length > 0 && (
                          <div>
                            <p className="text-xs font-semibold text-primary uppercase tracking-wide mb-2">Upcoming This Week</p>
                            {upcoming.map((t, ti) => (
                              <div key={ti} className="flex items-center justify-between p-2 rounded-lg bg-secondary/50 mb-1">
                                <span className="text-sm">{t?.title ?? ''}</span>
                                <div className="flex items-center gap-2">
                                  <Badge className={`${priorityColor(t?.priority ?? '')} text-xs`}>{t?.priority ?? ''}</Badge>
                                  <span className="text-xs text-muted-foreground">{t?.days_remaining ?? 0}d left</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                        {blockers.length > 0 && (
                          <div>
                            <p className="text-xs font-semibold text-destructive uppercase tracking-wide mb-2">Blockers</p>
                            {blockers.map((b, bi) => (
                              <div key={bi} className="p-3 rounded-lg bg-destructive/10 mb-1">
                                <p className="text-sm font-medium">{b?.title ?? ''}</p>
                                <p className="text-xs text-muted-foreground mt-1">{b?.description ?? ''}</p>
                                <Badge variant="secondary" className="text-xs font-mono mt-1">{b?.repo ?? ''}</Badge>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )
            })
          )}
        </TabsContent>

        <TabsContent value="weekly" className="mt-4 space-y-3">
          {weeklyReports.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16">
              <RiFileChartLine className="w-10 h-10 text-muted-foreground mb-3" />
              <p className="text-muted-foreground text-sm">No weekly reports generated yet. Click "Send Now" above to create one.</p>
            </div>
          ) : (
            weeklyReports.map((w, idx) => {
              const milestoneProgress = Array.isArray(w?.milestone_progress) ? w.milestone_progress : []
              const highlights = Array.isArray(w?.highlights) ? w.highlights : []
              const recommendations = Array.isArray(w?.recommendations) ? w.recommendations : []
              const isExpanded = expandedWeekly === idx
              return (
                <Card key={idx} className="border-none shadow-lg bg-card">
                  <CardContent className="p-5">
                    <button onClick={() => setExpandedWeekly(isExpanded ? null : idx)} className="w-full flex items-center justify-between text-left">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-[hsl(191,97%,70%)]/20 flex items-center justify-center">
                          <RiFileChartLine className="w-4 h-4 text-[hsl(191,97%,70%)]" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold">{w?.subject ?? 'Weekly Report'}</p>
                          <p className="text-xs text-muted-foreground">{w?.week_range ?? formatDate(w?.report_date)}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {w?.email_sent && <Badge variant="outline" className="text-xs gap-1"><RiCheckLine className="w-3 h-3" />Sent</Badge>}
                        {isExpanded ? <RiArrowUpSLine className="w-5 h-5 text-muted-foreground" /> : <RiArrowDownSLine className="w-5 h-5 text-muted-foreground" />}
                      </div>
                    </button>
                    {isExpanded && (
                      <div className="mt-4 space-y-4 border-t border-border pt-4">
                        {w?.recipient && <p className="text-xs text-muted-foreground">Sent to: {w.recipient}</p>}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          <div className="p-3 rounded-xl bg-secondary/50 text-center">
                            <p className="text-xl font-bold">{w?.metrics?.tasks_closed ?? 0}</p>
                            <p className="text-xs text-muted-foreground">Tasks Closed</p>
                          </div>
                          <div className="p-3 rounded-xl bg-secondary/50 text-center">
                            <p className="text-xl font-bold">{w?.metrics?.tasks_opened ?? 0}</p>
                            <p className="text-xs text-muted-foreground">Tasks Opened</p>
                          </div>
                          <div className="p-3 rounded-xl bg-secondary/50 text-center">
                            <p className="text-xl font-bold">{w?.metrics?.prs_merged ?? 0}</p>
                            <p className="text-xs text-muted-foreground">PRs Merged</p>
                          </div>
                          <div className="p-3 rounded-xl bg-secondary/50 text-center">
                            <p className="text-xl font-bold text-primary">{w?.metrics?.completion_rate ?? 0}%</p>
                            <p className="text-xs text-muted-foreground">Completion</p>
                          </div>
                        </div>
                        {milestoneProgress.length > 0 && (
                          <div>
                            <p className="text-xs font-semibold text-primary uppercase tracking-wide mb-3">Milestone Progress</p>
                            <div className="space-y-3">
                              {milestoneProgress.map((m, mi) => (
                                <div key={mi} className="space-y-1">
                                  <div className="flex items-center justify-between text-xs">
                                    <span className="font-medium">{m?.name ?? ''} <span className="text-muted-foreground font-mono">({m?.repo ?? ''})</span></span>
                                    <span>{m?.tasks_remaining ?? 0} remaining</span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <Progress value={m?.progress_percent ?? 0} className="flex-1 h-2" />
                                    <span className="text-xs font-semibold text-primary w-10 text-right">{m?.progress_percent ?? 0}%</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                        {highlights.length > 0 && (
                          <div>
                            <p className="text-xs font-semibold text-accent uppercase tracking-wide mb-2">Highlights</p>
                            <ul className="space-y-1">
                              {highlights.map((h, hi) => (
                                <li key={hi} className="text-sm flex items-start gap-2">
                                  <RiCheckLine className="w-4 h-4 text-accent mt-0.5 shrink-0" />
                                  <span>{h}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {recommendations.length > 0 && (
                          <div>
                            <p className="text-xs font-semibold text-[hsl(31,100%,65%)] uppercase tracking-wide mb-2">Recommendations</p>
                            <ul className="space-y-1">
                              {recommendations.map((r, ri) => (
                                <li key={ri} className="text-sm flex items-start gap-2">
                                  <RiArrowRightLine className="w-4 h-4 text-[hsl(31,100%,65%)] mt-0.5 shrink-0" />
                                  <span>{r}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )
            })
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Settings Screen
// ---------------------------------------------------------------------------
function SettingsScreen({
  repos, email, onSaveRepos, onSaveEmail
}: {
  repos: string[]; email: string; onSaveRepos: (repos: string[]) => void; onSaveEmail: (email: string) => void
}) {
  const [newRepo, setNewRepo] = useState('')
  const [localRepos, setLocalRepos] = useState<string[]>(repos)
  const [localEmail, setLocalEmail] = useState(email)
  const [schedules, setSchedules] = useState<Schedule[]>([])
  const [schedulesLoading, setSchedulesLoading] = useState(false)
  const [schedulesError, setSchedulesError] = useState('')
  const [toggling, setToggling] = useState<string | null>(null)
  const [logs, setLogs] = useState<ExecutionLog[]>([])
  const [logsLoading, setLogsLoading] = useState(false)
  const [showLogsFor, setShowLogsFor] = useState<string | null>(null)
  const [saveStatus, setSaveStatus] = useState('')

  const loadSchedules = useCallback(async () => {
    setSchedulesLoading(true)
    setSchedulesError('')
    try {
      const result = await listSchedules()
      if (result.success) {
        const relevant = (Array.isArray(result.schedules) ? result.schedules : []).filter(
          s => s.id === DAILY_SCHEDULE_ID || s.id === WEEKLY_SCHEDULE_ID
        )
        setSchedules(relevant)
      } else {
        setSchedulesError(result.error ?? 'Failed to load schedules')
      }
    } catch {
      setSchedulesError('Failed to load schedules')
    } finally {
      setSchedulesLoading(false)
    }
  }, [])

  useEffect(() => {
    loadSchedules()
  }, [loadSchedules])

  useEffect(() => {
    setLocalRepos(repos)
  }, [repos])

  useEffect(() => {
    setLocalEmail(email)
  }, [email])

  const handleAddRepo = () => {
    const trimmed = newRepo.trim()
    if (!trimmed) return
    if (!/^[\w.-]+\/[\w.-]+$/.test(trimmed)) {
      setSaveStatus('Invalid repo format. Use owner/repo (e.g., facebook/react)')
      return
    }
    if (localRepos.includes(trimmed)) {
      setSaveStatus('Repository already added.')
      return
    }
    setLocalRepos(prev => [...prev, trimmed])
    setNewRepo('')
    setSaveStatus('')
  }

  const handleRemoveRepo = (repo: string) => {
    setLocalRepos(prev => prev.filter(r => r !== repo))
  }

  const handleSave = () => {
    onSaveRepos(localRepos)
    onSaveEmail(localEmail)
    setSaveStatus('Settings saved successfully!')
  }

  const handleToggleSchedule = async (schedule: Schedule) => {
    setToggling(schedule.id)
    try {
      if (schedule.is_active) {
        await pauseSchedule(schedule.id)
      } else {
        await resumeSchedule(schedule.id)
      }
      await loadSchedules()
    } catch {
      setSchedulesError('Failed to toggle schedule')
    } finally {
      setToggling(null)
    }
  }

  const handleViewLogs = async (scheduleId: string) => {
    if (showLogsFor === scheduleId) {
      setShowLogsFor(null)
      return
    }
    setShowLogsFor(scheduleId)
    setLogsLoading(true)
    try {
      const result = await getScheduleLogs(scheduleId, { limit: 10 })
      if (result.success) {
        setLogs(Array.isArray(result.executions) ? result.executions : [])
      } else {
        setLogs([])
      }
    } catch {
      setLogs([])
    } finally {
      setLogsLoading(false)
    }
  }

  const dailySchedule = schedules.find(s => s.id === DAILY_SCHEDULE_ID)
  const weeklySchedule = schedules.find(s => s.id === WEEKLY_SCHEDULE_ID)

  const scheduleCards = [
    { label: 'Daily Digest', id: DAILY_SCHEDULE_ID, schedule: dailySchedule, cron: '0 8 * * *', timezone: 'America/New_York', color: 'bg-[hsl(31,100%,65%)]', icon: <RiMailLine className="w-5 h-5 text-[hsl(231,18%,10%)]" /> },
    { label: 'Weekly Report', id: WEEKLY_SCHEDULE_ID, schedule: weeklySchedule, cron: '0 9 * * 1', timezone: 'America/New_York', color: 'bg-[hsl(191,97%,70%)]', icon: <RiFileChartLine className="w-5 h-5 text-[hsl(231,18%,10%)]" /> },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Settings</h2>
        <p className="text-sm text-muted-foreground">Configure your repositories, email, and schedule preferences</p>
      </div>

      {saveStatus && (
        <div className="flex items-center gap-2 text-sm p-3 rounded-xl bg-secondary/50">
          <RiInformationLine className="w-4 h-4 text-primary shrink-0" />
          <span>{saveStatus}</span>
        </div>
      )}

      <Card className="border-none shadow-xl bg-card">
        <CardHeader>
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <RiGithubLine className="w-5 h-5" />
            GitHub Repositories
          </CardTitle>
          <CardDescription className="text-xs">Add repos in owner/repo format (e.g., facebook/react)</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input
              placeholder="owner/repo"
              value={newRepo}
              onChange={(e) => setNewRepo(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleAddRepo() }}
              className="flex-1"
            />
            <Button onClick={handleAddRepo} size="sm" className="gap-1 shrink-0">
              <RiAddLine className="w-4 h-4" /> Add
            </Button>
          </div>
          {localRepos.length === 0 ? (
            <p className="text-sm text-muted-foreground">No repositories added yet.</p>
          ) : (
            <div className="space-y-2">
              {localRepos.map(repo => (
                <div key={repo} className="flex items-center justify-between p-3 rounded-xl bg-secondary/50">
                  <div className="flex items-center gap-2">
                    <RiGithubLine className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm font-mono">{repo}</span>
                  </div>
                  <button onClick={() => handleRemoveRepo(repo)} className="text-muted-foreground hover:text-destructive transition-colors">
                    <RiDeleteBinLine className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border-none shadow-xl bg-card">
        <CardHeader>
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <RiMailLine className="w-5 h-5" />
            Email Configuration
          </CardTitle>
          <CardDescription className="text-xs">Email address for digest and report delivery</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <Input
              placeholder="you@example.com"
              type="email"
              value={localEmail}
              onChange={(e) => setLocalEmail(e.target.value)}
              className="flex-1"
            />
          </div>
        </CardContent>
      </Card>

      <Card className="border-none shadow-xl bg-card">
        <CardHeader>
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <RiCalendarLine className="w-5 h-5" />
            Schedule Configuration
          </CardTitle>
          <CardDescription className="text-xs">Manage automated digest and report schedules</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {schedulesLoading && !schedules.length ? (
            <div className="space-y-3">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </div>
          ) : schedulesError ? (
            <div className="text-sm text-destructive flex items-center gap-2">
              <RiAlertLine className="w-4 h-4" />
              <span>{schedulesError}</span>
              <Button variant="ghost" size="sm" onClick={loadSchedules}>Retry</Button>
            </div>
          ) : (
            scheduleCards.map(sc => {
              const isActive = sc.schedule?.is_active ?? false
              const nextRun = sc.schedule?.next_run_time
              const isToggling = toggling === sc.id
              const isShowingLogs = showLogsFor === sc.id
              return (
                <div key={sc.id} className="space-y-3">
                  <div className="p-4 rounded-xl bg-secondary/50">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-xl ${sc.color} flex items-center justify-center`}>
                          {sc.icon}
                        </div>
                        <div>
                          <p className="text-sm font-semibold">{sc.label}</p>
                          <p className="text-xs text-muted-foreground">{cronToHuman(sc.cron)} ({sc.timezone})</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-muted-foreground">{isActive ? 'Active' : 'Paused'}</span>
                          <Switch
                            checked={isActive}
                            onCheckedChange={() => handleToggleSchedule(sc.schedule!)}
                            disabled={isToggling || !sc.schedule}
                          />
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between mt-3">
                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        {nextRun && (
                          <span className="flex items-center gap-1">
                            <RiTimeLine className="w-3 h-3" /> Next: {formatDateTime(nextRun)}
                          </span>
                        )}
                        <Badge variant={isActive ? 'default' : 'secondary'} className="text-xs">
                          {isActive ? 'Running' : 'Paused'}
                        </Badge>
                      </div>
                      <button onClick={() => handleViewLogs(sc.id)} className="text-xs text-primary hover:underline flex items-center gap-1">
                        <RiHistoryLine className="w-3 h-3" />
                        {isShowingLogs ? 'Hide Logs' : 'View Logs'}
                      </button>
                    </div>
                  </div>
                  {isShowingLogs && (
                    <div className="pl-4">
                      {logsLoading ? (
                        <div className="space-y-2">
                          <Skeleton className="h-10 w-full" />
                          <Skeleton className="h-10 w-full" />
                        </div>
                      ) : logs.length === 0 ? (
                        <p className="text-xs text-muted-foreground py-2">No execution logs found.</p>
                      ) : (
                        <div className="space-y-2 max-h-60 overflow-y-auto">
                          {logs.map((log, li) => (
                            <div key={log.id ?? li} className="flex items-center justify-between p-2 rounded-lg bg-secondary/30 text-xs">
                              <div className="flex items-center gap-2">
                                {log.success ? <RiCheckLine className="w-3 h-3 text-accent" /> : <RiCloseLine className="w-3 h-3 text-destructive" />}
                                <span>{formatDateTime(log.executed_at)}</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-muted-foreground">Attempt {log.attempt ?? 1}/{log.max_attempts ?? 1}</span>
                                <Badge variant={log.success ? 'outline' : 'destructive'} className="text-xs">
                                  {log.success ? 'Success' : 'Failed'}
                                </Badge>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            })
          )}
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={handleSave} className="gap-2 shadow-lg">
          <RiSaveLine className="w-4 h-4" />
          Save Settings
        </Button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Agent Status Panel
// ---------------------------------------------------------------------------
function AgentStatusPanel({ activeAgent }: { activeAgent: string | null }) {
  const agents = [
    { id: GITHUB_MONITOR_AGENT_ID, name: 'GitHub Monitor & Task Agent', purpose: 'Syncs issues, PRs, milestones' },
    { id: DAILY_DIGEST_AGENT_ID, name: 'Daily Digest Agent', purpose: 'Generates and emails daily digest' },
    { id: WEEKLY_REPORT_AGENT_ID, name: 'Weekly Report Agent', purpose: 'Generates and emails weekly report' },
  ]

  return (
    <Card className="border-none shadow-xl bg-card">
      <CardHeader className="py-3 px-4">
        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
          <RiCodeSSlashLine className="w-4 h-4" /> Agents
        </CardTitle>
      </CardHeader>
      <CardContent className="px-4 pb-3 pt-0 space-y-2">
        {agents.map(a => {
          const isActive = activeAgent === a.id
          return (
            <div key={a.id} className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full shrink-0 ${isActive ? 'bg-accent animate-pulse' : 'bg-muted-foreground/30'}`} />
              <div className="min-w-0">
                <p className={`text-xs font-medium truncate ${isActive ? 'text-foreground' : 'text-muted-foreground'}`}>{a.name}</p>
                <p className="text-[10px] text-muted-foreground truncate">{a.purpose}</p>
              </div>
            </div>
          )
        })}
      </CardContent>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Main Page
// ---------------------------------------------------------------------------
export default function Page() {
  const [activeScreen, setActiveScreen] = useState<'dashboard' | 'tasks' | 'reports' | 'settings'>('dashboard')
  const [sampleMode, setSampleMode] = useState(false)
  const [activeAgent, setActiveAgent] = useState<string | null>(null)

  // Data state
  const [tasks, setTasks] = useState<TaskItem[]>([])
  const [milestones, setMilestones] = useState<MilestoneItem[]>([])
  const [pullRequests, setPullRequests] = useState<PullRequestItem[]>([])
  const [summary, setSummary] = useState<SummaryData | null>(null)
  const [digests, setDigests] = useState<DigestData[]>([])
  const [weeklyReports, setWeeklyReports] = useState<WeeklyReportData[]>([])

  // Settings state
  const [repos, setRepos] = useState<string[]>([])
  const [email, setEmail] = useState('')

  // UI state
  const [syncing, setSyncing] = useState(false)
  const [loading, setLoading] = useState(false)
  const [statusMsg, setStatusMsg] = useState('')

  // Load settings from localStorage
  useEffect(() => {
    try {
      const savedRepos = localStorage.getItem('devtrack_repos')
      if (savedRepos) setRepos(JSON.parse(savedRepos))
      const savedEmail = localStorage.getItem('devtrack_email')
      if (savedEmail) setEmail(savedEmail)
    } catch {
      // ignore
    }
  }, [])

  // Sample mode
  useEffect(() => {
    if (sampleMode) {
      setTasks(SAMPLE_TASKS)
      setMilestones(SAMPLE_MILESTONES)
      setPullRequests(SAMPLE_PRS)
      setSummary(SAMPLE_SUMMARY)
      setDigests([SAMPLE_DIGEST])
      setWeeklyReports([SAMPLE_WEEKLY])
    } else {
      setTasks([])
      setMilestones([])
      setPullRequests([])
      setSummary(null)
      setDigests([])
      setWeeklyReports([])
    }
  }, [sampleMode])

  const handleSaveRepos = (newRepos: string[]) => {
    setRepos(newRepos)
    try { localStorage.setItem('devtrack_repos', JSON.stringify(newRepos)) } catch {}
  }

  const handleSaveEmail = (newEmail: string) => {
    setEmail(newEmail)
    try { localStorage.setItem('devtrack_email', newEmail) } catch {}
  }

  const handleSync = async () => {
    if (repos.length === 0 && !sampleMode) {
      setStatusMsg('Please add repositories in Settings first.')
      return
    }
    setSyncing(true)
    setStatusMsg('Syncing with GitHub...')
    setActiveAgent(GITHUB_MONITOR_AGENT_ID)
    try {
      const repoList = repos.join(', ')
      const message = `Fetch all issues, PRs, and milestones from these repositories: ${repoList}. Categorize by deadline urgency.`
      const result = await callAIAgent(message, GITHUB_MONITOR_AGENT_ID)
      if (result.success) {
        const parsed = parseLLMJson(result?.response?.result)
        if (parsed && !parsed.error) {
          const parsedTasks = Array.isArray(parsed?.tasks) ? parsed.tasks : []
          const parsedMilestones = Array.isArray(parsed?.milestones) ? parsed.milestones : []
          const parsedPRs = Array.isArray(parsed?.pull_requests) ? parsed.pull_requests : []
          setTasks(parsedTasks)
          setMilestones(parsedMilestones)
          setPullRequests(parsedPRs)
          if (parsed?.summary) {
            setSummary(parsed.summary as SummaryData)
          } else {
            const crit = parsedTasks.filter((t: TaskItem) => t.priority?.toLowerCase() === 'critical').length
            const high = parsedTasks.filter((t: TaskItem) => t.priority?.toLowerCase() === 'high').length
            const med = parsedTasks.filter((t: TaskItem) => t.priority?.toLowerCase() === 'medium').length
            const low = parsedTasks.filter((t: TaskItem) => t.priority?.toLowerCase() === 'low').length
            setSummary({
              total_tasks: parsedTasks.length,
              critical_count: crit,
              high_count: high,
              medium_count: med,
              low_count: low,
              open_prs: parsedPRs.filter((p: PullRequestItem) => p.state?.toLowerCase() === 'open').length,
              milestones_due_this_week: 0,
              last_synced: new Date().toISOString(),
            })
          }
          setStatusMsg(`Synced successfully! Found ${parsedTasks.length} tasks, ${parsedMilestones.length} milestones, ${parsedPRs.length} PRs.`)
        } else {
          setStatusMsg('Sync completed but response could not be parsed.')
        }
      } else {
        setStatusMsg(`Sync failed: ${result?.error ?? 'Unknown error'}`)
      }
    } catch (e) {
      setStatusMsg('An error occurred during sync.')
    } finally {
      setSyncing(false)
      setActiveAgent(null)
    }
  }

  const navItems = [
    { key: 'dashboard' as const, label: 'Dashboard', icon: <RiDashboardLine className="w-5 h-5" /> },
    { key: 'tasks' as const, label: 'Task Board', icon: <RiTaskLine className="w-5 h-5" /> },
    { key: 'reports' as const, label: 'Reports', icon: <RiFileChartLine className="w-5 h-5" /> },
    { key: 'settings' as const, label: 'Settings', icon: <RiSettingsLine className="w-5 h-5" /> },
  ]

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground flex">
        {/* Sidebar */}
        <aside className="w-64 min-h-screen bg-[hsl(231,18%,12%)] border-r border-[hsl(232,16%,22%)] flex flex-col shrink-0 hidden md:flex">
          <div className="p-5 flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center">
              <RiGitBranchLine className="w-5 h-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight">DevTrack</h1>
              <p className="text-[10px] text-muted-foreground">GitHub Project Manager</p>
            </div>
          </div>

          <Separator className="bg-[hsl(232,16%,22%)]" />

          <nav className="flex-1 p-3 space-y-1">
            {navItems.map(item => {
              const isActive = activeScreen === item.key
              return (
                <button
                  key={item.key}
                  onClick={() => setActiveScreen(item.key)}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${isActive ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:text-foreground hover:bg-[hsl(232,16%,20%)]'}`}
                >
                  {item.icon}
                  {item.label}
                </button>
              )
            })}
          </nav>

          <div className="p-3 space-y-3">
            <AgentStatusPanel activeAgent={activeAgent} />
          </div>
        </aside>

        {/* Mobile nav */}
        <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-[hsl(231,18%,12%)] border-t border-[hsl(232,16%,22%)] flex items-center justify-around py-2 px-1">
          {navItems.map(item => {
            const isActive = activeScreen === item.key
            return (
              <button
                key={item.key}
                onClick={() => setActiveScreen(item.key)}
                className={`flex flex-col items-center gap-0.5 p-2 rounded-xl transition-colors ${isActive ? 'text-primary' : 'text-muted-foreground'}`}
              >
                {item.icon}
                <span className="text-[10px]">{item.label}</span>
              </button>
            )
          })}
        </div>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto pb-20 md:pb-0">
          <div className="max-w-6xl mx-auto p-4 md:p-6 lg:p-8">
            {/* Top bar */}
            <div className="flex items-center justify-between mb-6">
              <div className="md:hidden flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
                  <RiGitBranchLine className="w-4 h-4 text-primary-foreground" />
                </div>
                <span className="text-sm font-bold">DevTrack</span>
              </div>
              <div className="flex items-center gap-3 ml-auto">
                <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground cursor-pointer">Sample Data</Label>
                <Switch id="sample-toggle" checked={sampleMode} onCheckedChange={setSampleMode} />
              </div>
            </div>

            {/* Screen content */}
            {activeScreen === 'dashboard' && (
              <DashboardScreen
                tasks={tasks} milestones={milestones} pullRequests={pullRequests} summary={summary}
                loading={loading} syncing={syncing} onSync={handleSync} statusMsg={statusMsg}
                repos={repos} sampleMode={sampleMode}
              />
            )}
            {activeScreen === 'tasks' && (
              <TaskBoardScreen
                tasks={tasks} milestones={milestones} loading={loading} syncing={syncing}
                onSync={handleSync} sampleMode={sampleMode}
              />
            )}
            {activeScreen === 'reports' && (
              <ReportsScreen
                tasks={tasks} email={email} digests={digests} weeklyReports={weeklyReports}
                onAddDigest={(d) => setDigests(prev => [d, ...prev])}
                onAddWeekly={(w) => setWeeklyReports(prev => [w, ...prev])}
                activeAgent={activeAgent}
              />
            )}
            {activeScreen === 'settings' && (
              <SettingsScreen
                repos={repos} email={email}
                onSaveRepos={handleSaveRepos} onSaveEmail={handleSaveEmail}
              />
            )}
          </div>
        </main>
      </div>
    </ErrorBoundary>
  )
}
