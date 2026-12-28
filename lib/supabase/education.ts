import { createClient } from '@/utils/supabase/client'
import { University } from '@/types/education';

const supabase = createClient()

// =====================================
// UNIVERSITIES
// =====================================

export async function getAllUniversities(): Promise<University[]> {
  const { data, error } = await supabase
    .from('universities')
    .select('*')
    .order('name')

  if (error) {
    console.error('Error fetching universities:', JSON.stringify(error, null, 2))
    // Fallback data for testing/dev if DB is missing
    console.warn('Using fallback university data');
    return [
      { id: '1', name: 'Chulalongkorn University', country: 'Thailand', city: 'Bangkok' },
      { id: '2', name: 'Mahidol University', country: 'Thailand', city: 'Nakhon Pathom' },
      { id: '3', name: 'Thammasat University', country: 'Thailand', city: 'Bangkok' },
      { id: '4', name: 'Kasetsart University', country: 'Thailand', city: 'Bangkok' },
      { id: '5', name: 'Chiang Mai University', country: 'Thailand', city: 'Chiang Mai' },
      { id: '6', name: 'King Mongkut\'s Institute of Technology Ladkrabang', country: 'Thailand', city: 'Bangkok' },
      { id: '7', name: 'Khon Kaen University', country: 'Thailand', city: 'Khon Kaen' },
      { id: '8', name: 'Prince of Songkla University', country: 'Thailand', city: 'Songkhla' }
    ] as University[];
  }

  return data || []
}

export async function createUniversity(university: Omit<University, 'id' | 'created_at' | 'updated_at'>): Promise<University> {
  const response = await fetch('/api/admin/universities', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(university),
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || 'Failed to create university')
  }

  const { university: createdUniversity } = await response.json()
  return createdUniversity
}

export async function updateUniversity(id: string, updates: Partial<University>): Promise<University> {
  const response = await fetch(`/api/admin/universities/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(updates),
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || 'Failed to update university')
  }

  const { university: updatedUniversity } = await response.json()
  return updatedUniversity
}

export async function deleteUniversity(id: string): Promise<void> {
  const response = await fetch(`/api/admin/universities/${id}`, {
    method: 'DELETE',
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || 'Failed to delete university')
  }
}

// =====================================
// USER UNIVERSITY TARGETS
// =====================================

// =====================================
// USER INTEREST PRIORITIES
// =====================================

// =====================================
// AI ROADMAPS
// =====================================

// =====================================
// UNIVERSITY EXAMPLE MAPS
// =====================================

export async function getUniversityExampleMaps(universityId: string) {
  const { data, error } = await supabase
    .from('university_example_maps')
    .select('*')
    .eq('university_id', universityId)
    .order('created_at', { ascending: false })

  if (error) {
    if (error.code === '42P01') {
      console.warn('University example maps table missing, skipping.')
      return []
    }
    console.error('Error fetching university example maps:', error)
    return []
  }

  return data || []
}

// =====================================
// THAILAND ADMISSION PLANS
// =====================================

export async function getThailandUniversities(): Promise<University[]> {
  const { data, error } = await supabase
    .from('thailand_admission_plans')
    .select('university_name_th')

  if (error) {
    console.error('Error fetching Thailand universities:', error)
    return []
  }

  // Get unique universities
  const uniqueNames = Array.from(new Set(data.map(item => item.university_name_th))).sort();

  return uniqueNames.map((name, index) => ({
    id: `th-${index}`, // Temporary ID needed for University interface
    name: name,
    country: 'Thailand',
    city: 'Thailand', // Placeholder
  }));
}

export async function searchThailandCurriculums(query: string, level?: string) {
  if (!query || query.length < 2) return [];

  let dbQuery = supabase
    .from('thailand_admission_plans')
    .select('*')
    .or(`curriculum_name_th.ilike.%${query}%,curriculum_name_en.ilike.%${query}%,university_name_th.ilike.%${query}%`)
    .limit(50);

  if (level) {
    dbQuery = dbQuery.eq('level_name_th', level);
  }

  const { data, error } = await dbQuery;

  if (error) {
    console.error('Error searching Thailand curriculums:', error)
    return []
  }

  return data || []
}

export async function browseThailandCurriculums() {
  // Fetch a random set or purely ID based for browsing
  // Since random is hard in Supabase without function, we'll just fetch a range or distinct
  // For now, let's fetch a diverse set by just taking latest or simple limit
  const { data, error } = await supabase
    .from('thailand_admission_plans')
    .select('*')
    .limit(30);

  if (error) {
    console.error('Error browsing Thailand curriculums:', error)
    return []
  }

  return data || []
}