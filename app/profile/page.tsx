'use client'

import { fetchWithConsent } from "@/lib/consent/client";
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { createClient } from '@/utils/supabase/client'
import { isAbortError } from '@/lib/supabase/errors'
import { dateOfBirthProblem, normalizeDateOfBirth } from '@/lib/profile-completion'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { ToolPage } from '@/components/site/ToolPage'
import styles from '@/components/site/tool.module.css'
import { ArrowRight, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { MentorAvailabilitySettings } from '@/components/profile/MentorAvailabilitySettings'
import { BadgeGallery } from '@/components/profile/BadgeGallery'
import type { LearningJourneySummary } from '@/components/profile/profile-dashboard-utils'

interface UserProfile {
  id: string
  email: string | null
  full_name: string | null
  username: string
  avatar_url: string | null
  date_of_birth: string | null
  discord_uid: string | null
  education_level: 'high_school' | 'university' | 'unaffiliated' | null
  created_at: string | null
  updated_at: string | null
}

interface DashboardData {
  roles: string[]
  view: {
    isInstructorView: boolean
    themeClassName: 'dawn-theme' | 'dusk-theme'
    buttonClassName: 'ei-button-dawn' | 'ei-button-dusk'
    accentTextClassName: string
    surfaceBorderClassName: string
  }
  classrooms: Array<{
    classroomId: string
    role: string
    name: string
    description: string | null
  }>
  teams: Array<{
    teamId: string
    classroomId: string | null
    name: string
    isLeader: boolean
  }>
  projects: {
    count: number
    recent: Array<{
      id: string
      name: string
      created_at: string
    }>
  }
  workshops: {
    count: number
    recent: Array<{
      id: string
      title: string
      slug: string | null
    }>
  }
  reflections: {
    streak: number
    recent: Array<{
      id: string
      createdAt: string
      overallReflection: string | null
      satisfactionRating: number | null
      progressRating: number | null
      challengeRating: number | null
      topics: Array<{
        id: string
        text: string
        notes: string | null
      }>
    }>
  }
  learningJourney: LearningJourneySummary
  mentorAvailabilityDays: number
}

export default function ProfilePage() {
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [dashboard, setDashboard] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const supabase = createClient()

  const [fullName, setFullName] = useState('')
  const [username, setUsername] = useState('')
  const [dateOfBirth, setDateOfBirth] = useState('')
  const [discordId, setDiscordId] = useState('')
  const [educationLevel, setEducationLevel] = useState<'high_school' | 'university' | 'unaffiliated'>('high_school')

  useEffect(() => {
    fetchProfile()
  }, [])

  const createProfile = async (user: any) => {
    try {
      const { error: insertError } = await supabase.from('profiles').insert({
        id: user.id,
        email: user.email,
        full_name: user.user_metadata?.full_name || user.user_metadata?.name || null,
        username:
          user.user_metadata?.preferred_username ||
          user.email?.split('@')[0] ||
          `user_${user.id.slice(0, 8)}`,
        avatar_url: user.user_metadata?.avatar_url || null,
        education_level: 'high_school',
      })
      // Private profile columns are only readable for your own row, through get_my_profile.
      const { data: newProfile, error } = insertError
        ? { data: null, error: insertError }
        : await supabase.rpc('get_my_profile').single<UserProfile>()

      if (error || !newProfile) {
        console.error('Error creating profile:', error)
        toast.error('Failed to create profile')
        return null
      }

      setProfile(newProfile)
      setFullName(newProfile.full_name || '')
      setUsername(newProfile.username || '')
      setDateOfBirth(newProfile.date_of_birth || '')
      setDiscordId(newProfile.discord_uid || '')
      setEducationLevel(newProfile.education_level || 'high_school')
      toast.success('Profile created successfully')
      return newProfile as UserProfile
    } catch (error) {
      console.error('Profile creation error:', error)
      toast.error('Failed to create profile')
      return null
    }
  }

  const fetchDashboard = async () => {
    try {
      const response = await fetch('/api/profile/dashboard', { cache: 'no-store' })
      if (!response.ok) {
        throw new Error('Failed to load dashboard data')
      }

      const data = (await response.json()) as DashboardData
      setDashboard(data)
    } catch (error) {
      console.error('Dashboard fetch error:', error)
      toast.error('Some profile details could not be loaded')
      setDashboard(null)
    }
  }

  const fetchProfile = async () => {
    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser()

      if (authError || !user) {
        toast.error('Please log in to view your profile')
        return
      }

      let nextProfile: UserProfile | null = null

      const { data: profileData, error: profileError } = await supabase
        .rpc('get_my_profile')
        .single()

      if (profileError) {
        if (profileError.code === 'PGRST116') {
          nextProfile = await createProfile(user)
        } else if (!isAbortError(profileError)) {
          console.error('Error fetching profile:', profileError)
          toast.error('Failed to load profile')
        }
      } else {
        nextProfile = profileData as UserProfile
      }

      if (!nextProfile) {
        return
      }

      setProfile(nextProfile)
      setFullName(nextProfile.full_name || '')
      setUsername(nextProfile.username || '')
      setDateOfBirth(nextProfile.date_of_birth || '')
      setDiscordId(nextProfile.discord_uid || '')
      setEducationLevel(nextProfile.education_level || 'high_school')

      await fetchDashboard()
    } catch (error) {
      if (!isAbortError(error)) {
        console.error('Profile fetch error:', error)
        toast.error('Failed to load profile')
      }
    } finally {
      setLoading(false)
    }
  }

  const handleAvatarUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) {
      return
    }

    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)

      const response = await fetchWithConsent('/api/upload/avatar', {
        method: 'POST',
        body: formData,
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || 'Upload failed')
      }

      setProfile((current) =>
        current ? { ...current, avatar_url: result.fileUrl } : null
      )
      toast.success('Avatar updated successfully')
    } catch (error) {
      console.error('Avatar upload error:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to upload avatar')
    } finally {
      setUploading(false)
    }
  }

  const handleSaveProfile = async () => {
    if (!profile) {
      return
    }

    // Thai students often type the Buddhist Era year; store it as Gregorian.
    const nextDateOfBirth = dateOfBirth ? normalizeDateOfBirth(dateOfBirth) : null
    if (nextDateOfBirth && dateOfBirthProblem(nextDateOfBirth)) {
      toast.error('Please check your date of birth. The year looks wrong.')
      return
    }

    setSaving(true)
    try {
      const nextUpdatedAt = new Date().toISOString()

      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: fullName || null,
          username,
          date_of_birth: nextDateOfBirth,
          discord_uid: discordId || null,
          education_level: educationLevel,
          updated_at: nextUpdatedAt,
        })
        .eq('id', profile.id)

      if (error) {
        throw new Error('Failed to update profile')
      }

      setProfile((current) =>
        current
          ? {
              ...current,
              full_name: fullName || null,
              username,
              date_of_birth: nextDateOfBirth,
              discord_uid: discordId || null,
              education_level: educationLevel,
              updated_at: nextUpdatedAt,
            }
          : null
      )

      setIsEditing(false)
      toast.success('Profile updated successfully')
    } catch (error) {
      console.error('Profile save error:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to save profile')
    } finally {
      setSaving(false)
    }
  }

  const handleCancelEdit = () => {
    if (!profile) {
      return
    }

    setFullName(profile.full_name || '')
    setUsername(profile.username || '')
    setDateOfBirth(profile.date_of_birth || '')
    setDiscordId(profile.discord_uid || '')
    setEducationLevel(profile.education_level || 'high_school')
    setIsEditing(false)
  }

  if (loading) {
    return <ProfileLoadingState />
  }

  if (!profile) {
    return (
      <ToolPage width="narrow">
        <p className={styles.lead}>Profile not found. Please try logging out and back in.</p>
      </ToolPage>
    )
  }

  const isInstructorView = dashboard?.view.isInstructorView ?? false
  const stats = [
    isInstructorView
      ? { label: 'Classrooms', value: dashboard?.classrooms.length || 0 }
      : { label: 'Active Maps', value: dashboard?.learningJourney.activeMapCount || 0 },
    { label: 'Next Steps', value: dashboard?.learningJourney.nextNodes.length || 0 },
    { label: 'Streak', value: dashboard?.reflections.streak || 0 },
  ]

  return (
    <ToolPage width="narrow">
      <header className="flex items-center gap-5">
        <div className="relative shrink-0">
          <Avatar className="h-24 w-24 sm:h-28 sm:w-28">
            <AvatarImage src={profile.avatar_url ?? undefined} alt="Profile picture" />
            <AvatarFallback className="bg-[var(--site-raised)] text-3xl font-semibold text-[var(--site-paper)]">
              {profile.full_name?.charAt(0) || profile.username?.charAt(0) || 'U'}
            </AvatarFallback>
          </Avatar>
          <label
            htmlFor="avatar-upload"
            className="absolute -bottom-2 -right-2 grid h-11 w-11 cursor-pointer place-items-center rounded-full bg-[var(--site-raised)] transition-transform focus-within:outline focus-within:outline-2 focus-within:outline-[var(--site-accent)] active:scale-95"
            title="Change Avatar"
          >
            <Upload className="h-4 w-4" aria-hidden />
            <span className="sr-only">Change Avatar</span>
            <input
              id="avatar-upload"
              type="file"
              accept="image/*"
              onChange={handleAvatarUpload}
              disabled={uploading}
              className="sr-only"
            />
          </label>
        </div>
        <div className="min-w-0">
          <h1 className={`${styles.subtitle} break-words sm:text-3xl`}>{profile.full_name || profile.username}</h1>
          {profile.username && <p className="break-words text-[var(--site-secondary)]">@{profile.username}</p>}
        </div>
      </header>

      <p className={`${styles.quiet} mt-5 break-words`}>
        {profile.email}
        <br />
        {getEducationLabel(profile.education_level)} · Joined {formatDate(profile.created_at)}
      </p>

      <dl className="mt-6 flex gap-8">
        {stats.map(({ label, value }) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className={styles.quiet}>{label}</dt>
            <dd className="text-2xl font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      {isEditing ? (
        <section className={styles.section}>
          <h2 className={styles.subtitle}>Edit Profile Information</h2>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="full_name" className={styles.label}>Full Name</label>
              <input id="full_name" value={fullName} onChange={(e) => setFullName(e.target.value)} className={styles.input} />
            </div>
            <div>
              <label htmlFor="username" className={styles.label}>Username</label>
              <input id="username" value={username} onChange={(e) => setUsername(e.target.value)} className={styles.input} />
            </div>
            <div>
              <label htmlFor="education" className={styles.label}>Education Level</label>
              <select
                id="education"
                value={educationLevel}
                onChange={(e) => setEducationLevel(e.target.value as typeof educationLevel)}
                className={styles.input}
              >
                <option value="high_school">High School</option>
                <option value="university">University</option>
                <option value="unaffiliated">Unaffiliated</option>
              </select>
            </div>
            <div>
              <label htmlFor="discord" className={styles.label}>Discord User ID</label>
              <input
                id="discord"
                value={discordId}
                onChange={(e) => setDiscordId(e.target.value)}
                placeholder="e.g. username#0000"
                className={styles.input}
              />
            </div>
          </div>
          <div className={`${styles.actions} mt-6`}>
            <button type="button" onClick={handleCancelEdit} className="site-button-ghost">
              Cancel
            </button>
            <button type="button" onClick={handleSaveProfile} disabled={saving} className="site-button">
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </section>
      ) : (
        <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
          <button type="button" onClick={() => setIsEditing(true)} className="site-button">
            Edit profile
          </button>
          {profile.username && (
            <Link href={`/u/${profile.username}`} className="site-link">
              Portfolio
            </Link>
          )}
          <Link href="/me" className="site-link">
            Dashboard
          </Link>
        </div>
      )}

      <ProfileTabs dashboard={dashboard} isInstructorView={isInstructorView} userId={profile.id} />
    </ToolPage>
  )
}

type Tab = 'grid' | 'badges' | 'spaces'

function ProfileTabs({
  dashboard,
  isInstructorView,
  userId,
}: {
  dashboard: DashboardData | null
  isInstructorView: boolean
  userId: string
}) {
  const [activeTab, setActiveTab] = useState<Tab>('grid')
  const tabs: { id: Tab; label: string }[] = [
    { id: 'grid', label: isInstructorView ? 'Teaching' : 'Journey Grid' },
    { id: 'badges', label: 'Badges & Reflect' },
    { id: 'spaces', label: 'Spaces & Settings' },
  ]
  const nextNodes = dashboard?.learningJourney.nextNodes ?? []
  const reflections = dashboard?.reflections.recent.slice(0, 3) ?? []
  const classrooms = dashboard?.classrooms ?? []

  return (
    <section className={styles.section}>
      <div className="site-chips">
        {tabs.map(({ id, label }) => (
          <button key={id} type="button" onClick={() => setActiveTab(id)} aria-pressed={activeTab === id} className="site-chip">
            {label}
          </button>
        ))}
      </div>

      <div className="mt-5">
        {activeTab === 'grid' &&
          (nextNodes.length ? (
            <div className={styles.rows}>
              {nextNodes.map((item) => (
                <Link key={item.node.id} href={`/map/${item.map.id}`} className={styles.row}>
                  <span className="min-w-0">
                    {item.node.title}
                    <span className={`${styles.quiet} block font-normal`}>
                      {item.map.title} · {formatStatus(item.status)}
                    </span>
                  </span>
                  <ArrowRight aria-hidden />
                </Link>
              ))}
            </div>
          ) : (
            <div>
              <p className={styles.quiet}>No active map steps yet.</p>
              <Link href="/map" className="site-link mt-1">
                Explore pathlabs <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          ))}

        {activeTab === 'badges' && (
          <>
            <BadgeGallery userId={userId} />
            {reflections.length > 0 && (
              <>
                <h2 className={`${styles.subtitle} mt-8`}>Recent Reflections</h2>
                <div className={styles.rows}>
                  {reflections.map((r) => (
                    <div key={r.id} className="py-4">
                      <p>{r.overallReflection || 'Daily Reflection'}</p>
                      <p className={styles.quiet}>{formatDate(r.createdAt)}</p>
                    </div>
                  ))}
                </div>
              </>
            )}
          </>
        )}

        {activeTab === 'spaces' && (
          <>
            <h2 className={styles.subtitle}>Classrooms</h2>
            {classrooms.length ? (
              <div className={styles.rows}>
                {classrooms.map((c) => (
                  <Link key={c.classroomId} href={`/classrooms/${c.classroomId}`} className={styles.row}>
                    <span className="min-w-0">
                      {c.name}
                      <span className={`${styles.quiet} block font-normal`}>{c.role}</span>
                    </span>
                    <ArrowRight aria-hidden />
                  </Link>
                ))}
              </div>
            ) : (
              <p className={`${styles.quiet} mt-1`}>No classrooms joined yet.</p>
            )}
            <h2 className={`${styles.subtitle} mb-3 mt-8`}>Mentor Settings</h2>
            {isInstructorView ? (
              <MentorAvailabilitySettings userId={userId} />
            ) : (
              <p className={styles.quiet}>Mentor settings are available for instructors/mentors.</p>
            )}
          </>
        )}
      </div>
    </section>
  )
}

function ProfileLoadingState() {
  return (
    <ToolPage width="narrow">
      <div className="flex animate-pulse items-center gap-5 motion-reduce:animate-none" aria-busy>
        <div className="h-24 w-24 rounded-full bg-[var(--site-raised)]" />
        <div className="flex-1 space-y-3">
          <div className="h-6 w-40 rounded bg-[var(--site-raised)]" />
          <div className="h-4 w-28 rounded bg-[var(--site-raised)]" />
        </div>
      </div>
    </ToolPage>
  )
}

function getEducationLabel(value: UserProfile['education_level']) {
  switch (value) {
    case 'high_school':
      return 'High school'
    case 'university':
      return 'University'
    case 'unaffiliated':
      return 'Unaffiliated'
    default:
      return 'Education not set'
  }
}

function formatDate(value: string | null) {
  if (!value) {
    return 'Unknown'
  }

  return new Date(value).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function formatStatus(status: string) {
  return status.replace(/_/g, ' ')
}
