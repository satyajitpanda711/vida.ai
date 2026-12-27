/**
 * Starter cooked Indian dish composition reference (aligned with IFCT 2017 & ICMR-NIN).
 * Used to ground meal analysis in realistic cooked yields alongside raw IFCT 2017 data.
 */

export interface CookedIndianDish {
  id: string;
  name: string;
  aliases: string[];
  servingLabel: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export const COOKED_INDIAN_DISHES: CookedIndianDish[] = [
  {
    id: 'indb-roti',
    name: 'Whole Wheat Roti / Phulka',
    aliases: ['roti', 'chapati', 'phulka'],
    servingLabel: '1 medium roti (35g)',
    calories: 105,
    protein: 3.2,
    carbs: 20.5,
    fat: 1.0,
    fiber: 2.8,
  },
  {
    id: 'indb-dal-tadka',
    name: 'Dal Tadka (Toor / Moong)',
    aliases: ['dal tadka', 'dal', 'toor dal', 'moong dal', 'yellow dal'],
    servingLabel: '1 bowl (200g)',
    calories: 215,
    protein: 10.5,
    carbs: 28.0,
    fat: 6.5,
    fiber: 5.4,
  },
  {
    id: 'indb-rajma',
    name: 'Rajma Curry',
    aliases: ['rajma', 'rajma chawal', 'kidney bean curry'],
    servingLabel: '1 bowl (200g)',
    calories: 245,
    protein: 11.2,
    carbs: 34.0,
    fat: 6.8,
    fiber: 7.5,
  },
  {
    id: 'indb-paneer-tikka',
    name: 'Paneer Tikka',
    aliases: ['paneer tikka', 'grilled paneer', 'paneer'],
    servingLabel: '150g portion',
    calories: 365,
    protein: 23.0,
    carbs: 7.5,
    fat: 27.0,
    fiber: 1.2,
  },
  {
    id: 'indb-paneer-bhurji',
    name: 'Paneer Bhurji',
    aliases: ['paneer bhurji'],
    servingLabel: '150g bowl',
    calories: 350,
    protein: 21.5,
    carbs: 6.8,
    fat: 26.0,
    fiber: 1.5,
  },
  {
    id: 'indb-poha',
    name: 'Kanda Poha (with peanuts)',
    aliases: ['poha', 'kanda poha'],
    servingLabel: '1 plate (180g)',
    calories: 250,
    protein: 5.2,
    carbs: 42.0,
    fat: 6.8,
    fiber: 2.6,
  },
  {
    id: 'indb-idli',
    name: 'Steamed Idli',
    aliases: ['idli', 'idly'],
    servingLabel: '2 medium idlis (120g)',
    calories: 156,
    protein: 4.8,
    carbs: 31.0,
    fat: 0.8,
    fiber: 1.8,
  },
  {
    id: 'indb-masala-dosa',
    name: 'Masala Dosa',
    aliases: ['masala dosa', 'dosa'],
    servingLabel: '1 dosa (220g)',
    calories: 385,
    protein: 7.8,
    carbs: 58.0,
    fat: 13.5,
    fiber: 4.2,
  },
  {
    id: 'indb-khichdi',
    name: 'Moong Dal Khichdi',
    aliases: ['khichdi', 'dal khichdi'],
    servingLabel: '1 bowl (250g)',
    calories: 275,
    protein: 9.8,
    carbs: 44.0,
    fat: 6.2,
    fiber: 4.5,
  },
  {
    id: 'indb-curd',
    name: 'Plain Homemade Curd / Dahi',
    aliases: ['curd', 'dahi', 'yogurt'],
    servingLabel: '1 bowl (150g)',
    calories: 92,
    protein: 5.2,
    carbs: 6.8,
    fat: 4.8,
    fiber: 0,
  },
];

export function searchCookedIndianDishes(query: string, limit = 4): CookedIndianDish[] {
  const q = query.toLowerCase().trim();
  if (q.length < 2) return [];

  return COOKED_INDIAN_DISHES.filter(
    (d) =>
      d.name.toLowerCase().includes(q) ||
      d.aliases.some((a) => q.includes(a) || a.includes(q))
  ).slice(0, limit);
}
