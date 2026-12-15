import { describe, expect, it } from 'vitest'
import {
  getCategoriesData,
  getSoftwareListData,
  staticCategories,
  staticSoftwareList,
} from '@/data/software-data'

describe('software-data', () => {
  it('contains non-empty static categories and 22 valid software items', async () => {
    const categories = await getCategoriesData()
    const list = await getSoftwareListData()

    expect(categories).toEqual(staticCategories)
    expect(list).toHaveLength(22)

    const categoryIds = new Set(categories.map((item) => item.id))
    for (const software of staticSoftwareList) {
      expect(software.icon).toBeTruthy()
      expect(software.links.length).toBeGreaterThan(0)
      for (const cat of software.category) {
        expect(categoryIds.has(cat)).toBe(true)
      }
      for (const link of software.links) {
        expect(link.url).toMatch(/^https?:\/\//)
      }
    }
  })

  it('filters software list by category and case-insensitive search', async () => {
    const devItems = await getSoftwareListData({ category: 'dev' })
    expect(devItems.some((item) => item.id === 'vscode')).toBe(true)
    expect(devItems.every((item) => item.category.includes('dev'))).toBe(true)

    const searchItems = await getSoftwareListData({ search: 'steam' })
    expect(searchItems.map((item) => item.id)).toEqual(['steam'])
  })
})
