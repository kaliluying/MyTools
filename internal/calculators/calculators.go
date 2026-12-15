package calculators

import (
	"errors"
	"math"
)

var ErrInvalidInput = errors.New("invalid input")

type RetirementExpenses struct {
	Housing      float64 `json:"housing"`
	Food         float64 `json:"food"`
	Daily        float64 `json:"daily"`
	Medical      float64 `json:"medical"`
	Transport    float64 `json:"transport"`
	Electronic   float64 `json:"electronic"`
	Subscription float64 `json:"subscription"`
}

type RetirementInput struct {
	Expenses       RetirementExpenses `json:"expenses"`
	ReturnRate     float64            `json:"returnRate"`
	WithdrawalRate float64            `json:"withdrawalRate"`
	AnnualIncome   float64            `json:"annualIncome"`
}

type RetirementResult struct {
	AnnualExpense     float64  `json:"annualExpense"`
	FireAmount        float64  `json:"fireAmount"`
	ReturnAmount      float64  `json:"returnAmount"`
	WithdrawalAmount  float64  `json:"withdrawalAmount"`
	AnnualBalance     float64  `json:"annualBalance"`
	YearsToSpend      *float64 `json:"yearsToSpend"`
	YearsToRetirement *float64 `json:"yearsToRetirement"`
}

func Retirement(in RetirementInput) (RetirementResult, error) {
	e := in.Expenses
	vals := []float64{e.Housing, e.Food, e.Daily, e.Medical, e.Transport, e.Electronic, e.Subscription,
		in.ReturnRate, in.WithdrawalRate, in.AnnualIncome}
	for _, v := range vals {
		if math.IsNaN(v) || math.IsInf(v, 0) || v < 0 {
			return RetirementResult{}, ErrInvalidInput
		}
	}
	if in.ReturnRate > 100 || in.WithdrawalRate > 100 {
		return RetirementResult{}, ErrInvalidInput
	}

	annualExpense := e.Housing + e.Food + e.Daily + e.Medical + e.Transport + e.Electronic + e.Subscription
	fireAmount := annualExpense * 25
	returnAmount := (in.ReturnRate / 100) * fireAmount
	withdrawalAmount := (in.WithdrawalRate / 100) * fireAmount
	annualBalance := in.AnnualIncome*10000 - annualExpense

	var yearsToSpend *float64
	if in.WithdrawalRate != 0 && fireAmount != 0 {
		if in.WithdrawalRate > in.ReturnRate {
			r := in.ReturnRate / 100
			if r < 0.01 {
				net := withdrawalAmount - r*fireAmount
				if net > 0 {
					y := fireAmount / net
					yearsToSpend = &y
				}
			} else {
				current := fireAmount
				years := 0
				for current > 0 && years < 1000 {
					current = current*(1+r) - withdrawalAmount
					years++
				}
				if years < 1000 {
					y := float64(years)
					yearsToSpend = &y
				}
			}
		}
	}

	var yearsToRetirement *float64
	if annualBalance > 0 && fireAmount > 0 {
		current := 0.0
		years := 0
		const interestRate = 0.04
		for current < fireAmount && years < 1000 {
			current = current*(1+interestRate) + annualBalance
			years++
		}
		if years < 1000 {
			y := float64(years)
			yearsToRetirement = &y
		}
	}

	return RetirementResult{
		AnnualExpense:     annualExpense,
		FireAmount:        fireAmount,
		ReturnAmount:      returnAmount,
		WithdrawalAmount:  withdrawalAmount,
		AnnualBalance:     annualBalance,
		YearsToSpend:      yearsToSpend,
		YearsToRetirement: yearsToRetirement,
	}, nil
}

type HealthInput struct {
	Gender        string  `json:"gender"`
	Age           float64 `json:"age"`
	Height        float64 `json:"height"`
	Weight        float64 `json:"weight"`
	ActivityLevel string  `json:"activityLevel"`
	Neck          float64 `json:"neck"`
	Waist         float64 `json:"waist"`
	Hip           float64 `json:"hip"`
}

type HealthCategory struct {
	Text   string `json:"text"`
	Color  string `json:"color"`
	Advice string `json:"advice,omitempty"`
}

type IdealWeightRange struct {
	Min float64 `json:"min"`
	Max float64 `json:"max"`
}

type HealthResult struct {
	BMI                float64          `json:"bmi"`
	BMICategory        HealthCategory   `json:"bmiCategory"`
	IdealWeightRange   IdealWeightRange `json:"idealWeightRange"`
	BMR                float64          `json:"bmr"`
	DailyCalories      float64          `json:"dailyCalories"`
	WeightLossCalories float64          `json:"weightLossCalories"`
	WeightGainCalories float64          `json:"weightGainCalories"`
	BodyFatByBMI       float64          `json:"bodyFatByBmi"`
	BodyFatByWaist     float64          `json:"bodyFatByWaist"`
	BodyFatByNavy      float64          `json:"bodyFatByNavy"`
	BodyFatPercentage  float64          `json:"bodyFatPercentage"`
	BodyFatCategory    HealthCategory   `json:"bodyFatCategory"`
	DailyWaterIntake   float64          `json:"dailyWaterIntake"`
}

var activityMultipliers = map[string]float64{
	"sedentary":   1.2,
	"light":       1.375,
	"moderate":    1.55,
	"active":      1.725,
	"very-active": 1.9,
}

func round1(v float64) float64 { return math.Round(v*10) / 10 }

func Health(in HealthInput) (HealthResult, error) {
	if in.Gender != "male" && in.Gender != "female" {
		return HealthResult{}, ErrInvalidInput
	}
	if in.Height <= 0 || in.Weight <= 0 || in.Age <= 0 || math.IsNaN(in.Height) || math.IsNaN(in.Weight) || math.IsNaN(in.Age) {
		return HealthResult{}, ErrInvalidInput
	}
	if in.Neck < 0 || in.Waist < 0 || in.Hip < 0 {
		return HealthResult{}, ErrInvalidInput
	}

	var out HealthResult
	h := in.Height / 100
	out.BMI = in.Weight / (h * h)
	switch {
	case out.BMI < 18.5:
		out.BMICategory = HealthCategory{Text: "偏瘦", Color: "info", Advice: "建议增加营养摄入，适当运动增肌"}
	case out.BMI < 24:
		out.BMICategory = HealthCategory{Text: "正常", Color: "success", Advice: "保持良好的生活习惯"}
	case out.BMI < 28:
		out.BMICategory = HealthCategory{Text: "偏胖", Color: "warning", Advice: "建议控制饮食，增加运动"}
	default:
		out.BMICategory = HealthCategory{Text: "肥胖", Color: "error", Advice: "建议咨询医生，制定减重计划"}
	}
	out.IdealWeightRange = IdealWeightRange{Min: round1(18.5 * h * h), Max: round1(24 * h * h)}

	if in.Gender == "male" {
		out.BMR = 10*in.Weight + 6.25*in.Height - 5*in.Age + 5
	} else {
		out.BMR = 10*in.Weight + 6.25*in.Height - 5*in.Age - 161
	}
	mult, ok := activityMultipliers[in.ActivityLevel]
	if !ok {
		mult = 1.2
	}
	out.DailyCalories = math.Round(out.BMR * mult)
	out.WeightLossCalories = math.Round(out.DailyCalories - 500)
	out.WeightGainCalories = math.Round(out.DailyCalories + 500)

	genderValue := 0.0
	if in.Gender == "male" {
		genderValue = 1
	}
	bfBMI := 1.2*out.BMI + 0.23*in.Age - 5.4 - 10.8*genderValue
	out.BodyFatByBMI = math.Max(0, round1(bfBMI))

	if in.Waist > 0 && in.Weight > 0 {
		a := in.Waist * 0.74
		b := in.Weight*0.082 + 34.89
		if in.Gender == "male" {
			b = in.Weight*0.082 + 44.74
		}
		out.BodyFatByWaist = math.Max(0, round1((a-b)/in.Weight*100))
	}

	if in.Height > 0 && in.Neck > 0 && in.Waist > 0 {
		if in.Gender == "male" {
			denom := 1.0324 - 0.19077*math.Log10(in.Waist-in.Neck) + 0.15456*math.Log10(in.Height)
			if in.Waist > in.Neck && denom != 0 {
				out.BodyFatByNavy = math.Max(0, round1(495/denom-450))
			}
		} else if in.Hip > 0 {
			v := in.Waist + in.Hip - in.Neck
			denom := 1.29579 - 0.35004*math.Log10(v) + 0.22100*math.Log10(in.Height)
			if v > 0 && denom != 0 {
				out.BodyFatByNavy = math.Max(0, round1(495/denom-450))
			}
		}
	}

	values := []float64{}
	for _, v := range []float64{out.BodyFatByBMI, out.BodyFatByWaist, out.BodyFatByNavy} {
		if v > 0 {
			values = append(values, v)
		}
	}
	if len(values) > 0 {
		sum := 0.0
		for _, v := range values {
			sum += v
		}
		out.BodyFatPercentage = round1(sum / float64(len(values)))
	}

	bf := out.BodyFatPercentage
	if in.Gender == "male" {
		switch {
		case bf < 6:
			out.BodyFatCategory = HealthCategory{Text: "偏低", Color: "warning"}
		case bf < 14:
			out.BodyFatCategory = HealthCategory{Text: "运动员", Color: "success"}
		case bf < 18:
			out.BodyFatCategory = HealthCategory{Text: "健康", Color: "success"}
		case bf < 25:
			out.BodyFatCategory = HealthCategory{Text: "正常", Color: "info"}
		default:
			out.BodyFatCategory = HealthCategory{Text: "偏高", Color: "error"}
		}
	} else {
		switch {
		case bf < 14:
			out.BodyFatCategory = HealthCategory{Text: "偏低", Color: "warning"}
		case bf < 21:
			out.BodyFatCategory = HealthCategory{Text: "运动员", Color: "success"}
		case bf < 25:
			out.BodyFatCategory = HealthCategory{Text: "健康", Color: "success"}
		case bf < 32:
			out.BodyFatCategory = HealthCategory{Text: "正常", Color: "info"}
		default:
			out.BodyFatCategory = HealthCategory{Text: "偏高", Color: "error"}
		}
	}

	waterMult := 1.0
	if ok {
		waterMult = (mult-1)*0.5 + 1
	}
	out.DailyWaterIntake = math.Round(in.Weight * 35 * waterMult)
	return out, nil
}

type SubCategory struct {
	ID           int     `json:"id"`
	Name         string  `json:"name"`
	Type         string  `json:"type"`
	Value        float64 `json:"value"`
	BillingCycle string  `json:"billingCycle,omitempty"`
}

type AssetCategory struct {
	ID         int           `json:"id"`
	Name       string        `json:"name"`
	Percentage float64       `json:"percentage"`
	Color      string        `json:"color"`
	Children   []SubCategory `json:"children"`
}

type AssetInput struct {
	TotalAmount float64         `json:"totalAmount"`
	Categories  []AssetCategory `json:"categories"`
}

type SubCategoryAmount struct {
	SubCategory
	Amount float64 `json:"amount"`
}

type Allocation struct {
	AssetCategory
	Amount          float64             `json:"amount"`
	ChildrenAmounts []SubCategoryAmount `json:"childrenAmounts"`
	Spent           float64             `json:"spent"`
	Remaining       float64             `json:"remaining"`
}

type AssetResult struct {
	TotalAmount    float64      `json:"totalAmount"`
	TotalAllocated float64      `json:"totalAllocated"`
	Allocations    []Allocation `json:"allocations"`
}

var DefaultAssetCategories = []AssetCategory{
	{ID: 1, Name: "成长性投资", Percentage: 25, Color: "#667eea", Children: []SubCategory{}},
	{ID: 2, Name: "紧急备用金", Percentage: 15, Color: "#f093fb", Children: []SubCategory{}},
	{ID: 3, Name: "生活开支", Percentage: 50, Color: "#4facfe", Children: []SubCategory{}},
	{ID: 4, Name: "奖励", Percentage: 10, Color: "#43e97b", Children: []SubCategory{}},
}

func AssetAllocation(in AssetInput) (AssetResult, error) {
	if math.IsNaN(in.TotalAmount) || math.IsInf(in.TotalAmount, 0) || in.TotalAmount < 0 {
		return AssetResult{}, ErrInvalidInput
	}
	categories := in.Categories
	if categories == nil {
		categories = make([]AssetCategory, len(DefaultAssetCategories))
		for i, c := range DefaultAssetCategories {
			categories[i] = c
			categories[i].Children = append([]SubCategory{}, c.Children...)
		}
	}
	out := AssetResult{TotalAmount: in.TotalAmount, Allocations: make([]Allocation, 0, len(categories))}
	for _, cat := range categories {
		if cat.Percentage < 0 || math.IsNaN(cat.Percentage) || math.IsNaN(in.TotalAmount) {
			return AssetResult{}, ErrInvalidInput
		}
		amount := in.TotalAmount * (cat.Percentage / 100)
		childrenAmounts := make([]SubCategoryAmount, 0, len(cat.Children))
		spent := 0.0
		for _, child := range cat.Children {
			var childAmount float64
			switch child.Type {
			case "percentage":
				childAmount = amount * (child.Value / 100)
			case "amount", "":
				childAmount = child.Value
				switch child.BillingCycle {
				case "yearly":
					childAmount /= 12
				case "quarterly":
					childAmount /= 3
				}
			default:
				return AssetResult{}, ErrInvalidInput
			}
			if math.IsNaN(childAmount) || math.IsInf(childAmount, 0) {
				return AssetResult{}, ErrInvalidInput
			}
			childrenAmounts = append(childrenAmounts, SubCategoryAmount{SubCategory: child, Amount: childAmount})
			spent += childAmount
		}
		childrenCopy := append([]SubCategory{}, cat.Children...)
		out.Allocations = append(out.Allocations, Allocation{
			AssetCategory:   AssetCategory{ID: cat.ID, Name: cat.Name, Percentage: cat.Percentage, Color: cat.Color, Children: childrenCopy},
			Amount:          amount,
			ChildrenAmounts: childrenAmounts,
			Spent:           spent,
			Remaining:       amount - spent,
		})
		out.TotalAllocated += amount
	}
	return out, nil
}
