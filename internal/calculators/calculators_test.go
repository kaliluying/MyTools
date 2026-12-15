package calculators

import (
	"errors"
	"math"
	"testing"
)

func almostEqual(a, b float64) bool { return math.Abs(a-b) < 1e-6 }

func TestRetirement(t *testing.T) {
	out, err := Retirement(RetirementInput{
		Expenses:       RetirementExpenses{Housing: 3000, Food: 2000, Daily: 1000, Medical: 500, Transport: 500, Electronic: 300, Subscription: 200},
		ReturnRate:     5,
		WithdrawalRate: 4,
		AnnualIncome:   12,
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if !almostEqual(out.AnnualExpense, 7500) || !almostEqual(out.FireAmount, 187500) {
		t.Fatalf("unexpected expense/fire: %+v", out)
	}
	if !almostEqual(out.ReturnAmount, 9375) || !almostEqual(out.WithdrawalAmount, 7500) {
		t.Fatalf("unexpected return/withdrawal: %+v", out)
	}
	if !almostEqual(out.AnnualBalance, 112500) {
		t.Fatalf("annual balance = %v", out.AnnualBalance)
	}
	if out.YearsToSpend != nil {
		t.Fatalf("expected infinite years to spend, got %v", *out.YearsToSpend)
	}
	if out.YearsToRetirement == nil || *out.YearsToRetirement != 2 {
		t.Fatalf("years to retirement = %v, want 2", out.YearsToRetirement)
	}
}

func TestRetirementLinearAndInfinite(t *testing.T) {
	linear, err := Retirement(RetirementInput{
		Expenses:       RetirementExpenses{Food: 1000},
		ReturnRate:     0,
		WithdrawalRate: 4,
	})
	if err != nil {
		t.Fatal(err)
	}
	if linear.YearsToSpend == nil || !almostEqual(*linear.YearsToSpend, 25) {
		t.Fatalf("linear years = %v, want 25", linear.YearsToSpend)
	}
	if linear.YearsToRetirement != nil {
		t.Fatalf("expected nil years to retirement, got %v", *linear.YearsToRetirement)
	}

	inf, err := Retirement(RetirementInput{
		Expenses:       RetirementExpenses{Food: 1000},
		ReturnRate:     5,
		WithdrawalRate: 4,
	})
	if err != nil {
		t.Fatal(err)
	}
	if inf.YearsToSpend != nil {
		t.Fatalf("expected infinite years to spend, got %v", *inf.YearsToSpend)
	}
}

func TestRetirementInvalid(t *testing.T) {
	cases := []RetirementInput{
		{Expenses: RetirementExpenses{Food: -1}},
		{ReturnRate: 101},
		{WithdrawalRate: -1},
		{AnnualIncome: math.NaN()},
		{ReturnRate: math.Inf(1)},
	}
	for i, in := range cases {
		if _, err := Retirement(in); !errors.Is(err, ErrInvalidInput) {
			t.Errorf("case %d: expected ErrInvalidInput, got %v", i, err)
		}
	}
}

func TestHealthMale(t *testing.T) {
	out, err := Health(HealthInput{
		Gender:        "male",
		Age:           30,
		Height:        175,
		Weight:        70,
		ActivityLevel: "moderate",
		Neck:          38,
		Waist:         85,
		Hip:           95,
	})
	if err != nil {
		t.Fatal(err)
	}
	if math.Abs(out.BMI-70/(1.75*1.75)) > 1e-6 {
		t.Fatalf("bmi = %v", out.BMI)
	}
	if out.BMICategory.Text != "正常" || out.BMICategory.Color != "success" {
		t.Fatalf("bmi category = %+v", out.BMICategory)
	}
	if out.IdealWeightRange.Min != 56.7 || out.IdealWeightRange.Max != 73.5 {
		t.Fatalf("ideal range = %+v", out.IdealWeightRange)
	}
	if out.BMR != 1648.75 {
		t.Fatalf("bmr = %v", out.BMR)
	}
	if out.DailyCalories != 2556 || out.WeightLossCalories != 2056 || out.WeightGainCalories != 3056 {
		t.Fatalf("calories = %v %v %v", out.DailyCalories, out.WeightLossCalories, out.WeightGainCalories)
	}
	if out.BodyFatByBMI != 18.1 {
		t.Fatalf("body fat bmi = %v", out.BodyFatByBMI)
	}
	if out.BodyFatByWaist != 17.7 {
		t.Fatalf("body fat waist = %v", out.BodyFatByWaist)
	}
	if out.BodyFatByNavy != 16.9 {
		t.Fatalf("body fat navy = %v", out.BodyFatByNavy)
	}
	if out.BodyFatPercentage != 17.6 || out.BodyFatCategory.Text != "健康" {
		t.Fatalf("body fat = %v %+v", out.BodyFatPercentage, out.BodyFatCategory)
	}
	if out.DailyWaterIntake != 3124 {
		t.Fatalf("water = %v", out.DailyWaterIntake)
	}
}

func TestHealthFemaleAndDefaults(t *testing.T) {
	out, err := Health(HealthInput{
		Gender: "female",
		Age:    25,
		Height: 160,
		Weight: 55,
	})
	if err != nil {
		t.Fatal(err)
	}
	wantBMI := 55 / (1.6 * 1.6)
	if math.Abs(out.BMI-wantBMI) > 1e-6 || out.BMICategory.Text != "正常" {
		t.Fatalf("bmi = %v category = %+v", out.BMI, out.BMICategory)
	}
	if out.BMR != 550+1000-125-161 {
		t.Fatalf("bmr = %v", out.BMR)
	}
	if out.DailyCalories != math.Round(out.BMR*1.2) {
		t.Fatalf("daily calories = %v", out.DailyCalories)
	}
	if out.BodyFatByWaist != 0 || out.BodyFatByNavy != 0 {
		t.Fatalf("waist/navy should be 0 without measurements: %+v", out)
	}
	if out.DailyWaterIntake != math.Round(55*35) {
		t.Fatalf("water = %v", out.DailyWaterIntake)
	}
}

func TestHealthInvalid(t *testing.T) {
	cases := []HealthInput{
		{Gender: "other", Age: 25, Height: 170, Weight: 60},
		{Gender: "male", Age: 0, Height: 170, Weight: 60},
		{Gender: "male", Age: 25, Height: 0, Weight: 60},
		{Gender: "male", Age: 25, Height: 170, Weight: -1},
		{Gender: "female", Age: 25, Height: 170, Weight: 60, Waist: -1},
	}
	for i, in := range cases {
		if _, err := Health(in); !errors.Is(err, ErrInvalidInput) {
			t.Errorf("case %d: expected ErrInvalidInput, got %v", i, err)
		}
	}
}

func TestAssetAllocationDefault(t *testing.T) {
	out, err := AssetAllocation(AssetInput{TotalAmount: 10000})
	if err != nil {
		t.Fatal(err)
	}
	if len(out.Allocations) != 4 || out.TotalAllocated != 10000 {
		t.Fatalf("unexpected result: %+v", out)
	}
	want := []float64{2500, 1500, 5000, 1000}
	for i, w := range want {
		if out.Allocations[i].Amount != w {
			t.Errorf("allocation %d = %v, want %v", i, out.Allocations[i].Amount, w)
		}
	}
	if out.Allocations[0].Name != "成长性投资" || out.Allocations[0].Remaining != 2500 {
		t.Fatalf("first allocation = %+v", out.Allocations[0])
	}
}

func TestAssetAllocationChildren(t *testing.T) {
	out, err := AssetAllocation(AssetInput{
		TotalAmount: 10000,
		Categories: []AssetCategory{{
			ID: 1, Name: "生活", Percentage: 50, Color: "#fff",
			Children: []SubCategory{
				{ID: 1, Name: "按比例", Type: "percentage", Value: 20},
				{ID: 2, Name: "年付", Type: "amount", Value: 1200, BillingCycle: "yearly"},
				{ID: 3, Name: "季付", Type: "amount", Value: 300, BillingCycle: "quarterly"},
				{ID: 4, Name: "月付", Type: "amount", Value: 250},
			},
		}},
	})
	if err != nil {
		t.Fatal(err)
	}
	a := out.Allocations[0]
	if a.Amount != 5000 || a.Spent != 1450 || a.Remaining != 3550 {
		t.Fatalf("allocation = %+v", a)
	}
	got := []float64{a.ChildrenAmounts[0].Amount, a.ChildrenAmounts[1].Amount, a.ChildrenAmounts[2].Amount, a.ChildrenAmounts[3].Amount}
	want := []float64{1000, 100, 100, 250}
	for i := range want {
		if got[i] != want[i] {
			t.Errorf("child %d = %v, want %v", i, got[i], want[i])
		}
	}
}

func TestAssetAllocationInvalid(t *testing.T) {
	cases := []AssetInput{
		{TotalAmount: -1},
		{TotalAmount: math.NaN()},
		{TotalAmount: 100, Categories: []AssetCategory{{Percentage: -1}}},
		{TotalAmount: 100, Categories: []AssetCategory{{Percentage: 100, Children: []SubCategory{{Type: "unknown"}}}}},
	}
	for i, in := range cases {
		if _, err := AssetAllocation(in); !errors.Is(err, ErrInvalidInput) {
			t.Errorf("case %d: expected ErrInvalidInput, got %v", i, err)
		}
	}
}
