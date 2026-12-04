import type { Payment, Text, Trace, Weekday } from './facts-types';

/* The names of the owners' answers in both languages: the fact pages and the read-back say them in the same words. */

export const ALLERGENS: Record<Trace, Text> = {
  gluten: { bg: 'глутен', en: 'gluten' },
  'gluten:wheat': { bg: 'глутен (пшеница)', en: 'gluten (wheat)' },
  'gluten:rye': { bg: 'глутен (ръж)', en: 'gluten (rye)' },
  'gluten:barley': { bg: 'глутен (ечемик)', en: 'gluten (barley)' },
  'gluten:oats': { bg: 'глутен (овес)', en: 'gluten (oats)' },
  'gluten:spelt': { bg: 'глутен (спелта)', en: 'gluten (spelt)' },
  'gluten:khorasan': { bg: 'глутен (камут)', en: 'gluten (khorasan)' },
  crustaceans: { bg: 'ракообразни', en: 'crustaceans' },
  eggs: { bg: 'яйца', en: 'eggs' },
  fish: { bg: 'риба', en: 'fish' },
  peanuts: { bg: 'фъстъци', en: 'peanuts' },
  soybeans: { bg: 'соя', en: 'soya' },
  milk: { bg: 'мляко', en: 'milk' },
  nuts: { bg: 'ядки', en: 'nuts' },
  'nuts:almonds': { bg: 'ядки (бадеми)', en: 'nuts (almonds)' },
  'nuts:hazelnuts': { bg: 'ядки (лешници)', en: 'nuts (hazelnuts)' },
  'nuts:walnuts': { bg: 'ядки (орехи)', en: 'nuts (walnuts)' },
  'nuts:cashews': { bg: 'ядки (кашу)', en: 'nuts (cashews)' },
  'nuts:pecans': { bg: 'ядки (пекан)', en: 'nuts (pecans)' },
  'nuts:brazils': { bg: 'ядки (бразилски орех)', en: 'nuts (Brazil nuts)' },
  'nuts:pistachios': { bg: 'ядки (шамфъстък)', en: 'nuts (pistachios)' },
  'nuts:macadamias': { bg: 'ядки (макадамия)', en: 'nuts (macadamias)' },
  celery: { bg: 'целина', en: 'celery' },
  mustard: { bg: 'синап', en: 'mustard' },
  sesame: { bg: 'сусам', en: 'sesame' },
  sulphites: { bg: 'сулфити', en: 'sulphites' },
  lupin: { bg: 'лупина', en: 'lupin' },
  molluscs: { bg: 'мекотели', en: 'molluscs' },
};
export const DAYS: Record<Weekday, Text> = {
  mon: { bg: 'понеделник', en: 'Monday' },
  tue: { bg: 'вторник', en: 'Tuesday' },
  wed: { bg: 'сряда', en: 'Wednesday' },
  thu: { bg: 'четвъртък', en: 'Thursday' },
  fri: { bg: 'петък', en: 'Friday' },
  sat: { bg: 'събота', en: 'Saturday' },
  sun: { bg: 'неделя', en: 'Sunday' },
};
export const METHODS = {
  cash: { bg: 'в брой', en: 'cash' },
  card: { bg: 'с карта', en: 'card' },
  'bank-transfer': { bg: 'по банков път', en: 'bank transfer' },
  revolut: { bg: 'с Revolut', en: 'Revolut' },
  'cash-on-delivery': { bg: 'с наложен платеж', en: 'cash on delivery' },
} as const satisfies Record<Payment['methods'][number], Text>;
