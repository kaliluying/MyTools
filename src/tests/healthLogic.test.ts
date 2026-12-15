import { describe, expect, it } from 'vitest'
import { calculateNavyBodyFat } from '@/modules/health-calculator/logic'

describe('calculateNavyBodyFat', () => {
  it('computes reasonable body fat percentage for valid measurements', () => {
    const male = calculateNavyBodyFat({
      gender: 'male',
      height: 175,
      neck: 38,
      waist: 85,
      hip: 95,
    })
    const female = calculateNavyBodyFat({
      gender: 'female',
      height: 165,
      neck: 33,
      waist: 72,
      hip: 96,
    })

    expect(male).toBeGreaterThan(0)
    expect(female).toBeGreaterThan(0)
  })

  it('returns 0 instead of NaN when waist/neck/hip inputs are invalid or non-positive', () => {
    expect(
      calculateNavyBodyFat({ gender: 'male', height: 170, neck: 80, waist: 80, hip: 95 })
    ).toBe(0)
    expect(
      calculateNavyBodyFat({ gender: 'male', height: 170, neck: 85, waist: 80, hip: 95 })
    ).toBe(0)
    expect(
      calculateNavyBodyFat({ gender: 'female', height: 165, neck: 90, waist: 40, hip: 40 })
    ).toBe(0)
    expect(
      calculateNavyBodyFat({ gender: 'female', height: 0, neck: 33, waist: 72, hip: 96 })
    ).toBe(0)
  })
})
