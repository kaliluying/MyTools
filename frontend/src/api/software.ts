import type { SoftwareItem, SoftwareCategory } from '@/types/software'
import { resolveIcon } from '@/utils/iconResolver'

// API基础URL配置
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api'

// 请求配置
const defaultHeaders = {
  'Content-Type': 'application/json',
}

// 通用请求函数
async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`

  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        ...defaultHeaders,
        ...options.headers,
      },
    })

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }

    return await response.json()
  } catch (error) {
    console.error('API request failed:', error)
    throw error
  }
}

// API响应类型
interface ApiResponse<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

interface SoftwareItemResponse {
  id: string
  name: string
  icon: string
  description: string
  fullDescription: string
  category: string[]
  links: Array<{ label: string; url: string }>
}

// 转换API响应为前端格式
function transformSoftwareItem(item: SoftwareItemResponse): SoftwareItem {
  return {
    id: item.id,
    name: item.name,
    icon: resolveIcon(item.icon),
    description: item.description,
    fullDescription: item.fullDescription,
    category: item.category,
    links: item.links,
  }
}

// 获取软件列表
export async function getSoftwareList(params?: {
  category?: string
  search?: string
}): Promise<SoftwareItem[]> {
  try {
    const queryParams = new URLSearchParams()
    if (params?.category && params.category !== 'all') {
      queryParams.append('category', params.category)
    }
    if (params?.search) {
      queryParams.append('search', params.search)
    }

    const endpoint = `/software/${queryParams.toString() ? `?${queryParams.toString()}` : ''}`
    const response = await request<ApiResponse<SoftwareItemResponse>>(endpoint)

    return response.results.map(transformSoftwareItem)
  } catch (error) {
    console.error('Failed to fetch software list:', error)
    // 返回空数组，前端会使用fallback数据
    return []
  }
}

// 获取单个软件详情
export async function getSoftwareItem(id: string): Promise<SoftwareItem | null> {
  try {
    const response = await request<SoftwareItemResponse>(`/software/${id}/`)
    return transformSoftwareItem(response)
  } catch (error) {
    console.error(`Failed to fetch software item ${id}:`, error)
    return null
  }
}

// 获取分类列表
export async function getCategories(): Promise<SoftwareCategory[]> {
  try {
    const response = await request<ApiResponse<SoftwareCategory>>('/categories/')
    return response.results
  } catch (error) {
    console.error('Failed to fetch categories:', error)
    // 返回空数组，前端会使用fallback数据
    return []
  }
}

// 检查API是否可用
export async function checkApiHealth(): Promise<boolean> {
  try {
    await request('/categories/')
    return true
  } catch {
    return false
  }
}
