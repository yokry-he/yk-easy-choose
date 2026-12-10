import { gramsPerUnit, preparationAmountLabel } from './ingredient-counts'
import { ingredientRestrictionTags, ingredientReviewTags, matchingRestrictions, restrictionIngredientLabel } from './restrictions'
import type { PreparationItem, Recipe } from './recipes'
import type { UiCopy } from './ui-copy'

type Choice = 'replacement' | 'skip'
type PrepStatus = 'pending' | 'ready' | 'review' | 'skipped'
export type RecipePreparation = {
  servings: number
  choices: Partial<Record<string, Choice>>
  prepared: Partial<Record<string, { name: string, quantity: number }>>
}

const minServings = 1
const maxServings = 8

export function readPreparation(recipe: Recipe, stored?: RecipePreparation): RecipePreparation {
  const servings = stored?.servings
  return {
    servings: typeof servings === 'number' && Number.isInteger(servings) && servings >= minServings && servings <= maxServings
      ? servings : recipe.servings,
    choices: stored?.choices ?? {},
    prepared: stored?.prepared ?? {}
  }
}

function prepareItem(item: PreparationItem, recipe: Recipe, preparation: RecipePreparation, excluded: string[]) {
  const choice = preparation.choices[item.id]
  const replacementMatches = item.replacement ? matchingRestrictions(
    [...ingredientRestrictionTags(item.replacement.name), ...(item.replacement.restricted ?? [])],
    [restrictionIngredientLabel(item.replacement.name)], excluded) : []
  const replacementDisabled = replacementMatches.length > 0
  const alternative = choice === 'replacement' && !replacementDisabled ? item.replacement : undefined
  const replaced = Boolean(alternative)
  const skipped = Boolean(item.optional && choice === 'skip')
  const name = alternative?.name ?? item.name
  const restrictionMatches = alternative || item.group === 'tools' ? []
    : matchingRestrictions(ingredientRestrictionTags(name), [restrictionIngredientLabel(name)], excluded)
  const reviewMatches = alternative || item.group === 'tools' ? [] : ingredientReviewTags(name, recipe.restricted)
    .filter(tag => excluded.includes(tag) && !restrictionMatches.includes(tag))
  const restrictionBlocked = restrictionMatches.length > 0 || reviewMatches.length > 0
  const stepName = alternative?.name ?? item.stepName ?? item.name
  const servings = preparation.servings
  const scale = item.scale === 'fixed' ? 1 : item.scale === 'per-serving' ? servings : servings / recipe.servings
  // 千克用量与克用量保留相同的称量精度，小份换算时也能保留原方用量。
  const precision = gramsPerUnit(item.unit) === 1000 ? 10000 : 10
  const amount = Math.round(item.amount * scale * precision) / precision
  // 用量没有具体毫升数时，用已准备的份数判断是否需要重新核对。
  const quantity = item.amountHint ? servings : amount
  const previous = preparation.prepared[item.id]
  let status: PrepStatus = 'pending'
  if (skipped) status = 'skipped'
  else if (!restrictionBlocked && previous?.name === name) status = previous.quantity >= quantity ? 'ready' : 'review'

  return {
    id: item.id, group: item.group, name, stepName, amount, quantity, status,
    ready: status === 'ready', review: status === 'review', skipped,
    required: !item.optional, optional: Boolean(item.optional),
    restrictionMatches, reviewMatches, restrictionBlocked, replacement: item.replacement, replacementDisabled, replaced
  }
}

export function updatePreparation(recipe: Recipe, current: RecipePreparation, excluded: string[], action: string, value: string) {
  if (action === 'prepServings') {
    const delta = Number(value)
    return delta === 1 || delta === -1
      ? { ...current, servings: Math.max(minServings, Math.min(maxServings, current.servings + delta)) }
      : current
  }
  const item = [...recipe.ingredients, ...recipe.tools].find(entry => entry.id === value)
  if (!item) return current

  const row = prepareItem(item, recipe, current, excluded)
  const prepared = { ...current.prepared }
  if (action === 'prepCheck' && !row.skipped && !row.restrictionBlocked) {
    if (row.ready) delete prepared[item.id]
    else prepared[item.id] = { name: row.name, quantity: row.quantity }
    return { ...current, prepared }
  }
  const choice = action === 'prepReplace' && item.replacement && !row.replacementDisabled ? 'replacement'
    : action === 'prepSkip' && item.optional ? 'skip' : undefined
  if (!choice) return current

  const choices = { ...current.choices }
  if (choices[item.id] === choice) delete choices[item.id]
  else choices[item.id] = choice
  delete prepared[item.id]
  return { ...current, choices, prepared }
}

export function recipePreparationView(recipe: Recipe, current: RecipePreparation, excluded: string[], onlyPending: boolean, copy: UiCopy) {
  const headings = { food: copy.prepIngredients, seasoning: copy.prepSeasonings, tools: copy.prepTools }
  const items = [...recipe.ingredients, ...recipe.tools].map(item => {
    const row = prepareItem(item, recipe, current, excluded)
    return {
      ...row,
      restrictionLabel: row.restrictionMatches.join('、'),
      ingredientReviewLabel: row.reviewMatches.join('、'),
      amountLabel: preparationAmountLabel(item, row.amount, row.name, copy.approximate),
      replacementLabel: row.replaced
        ? copy.prepRestoreOriginal + item.name : copy.prepUseReplacement + (item.replacement?.name ?? '')
    }
  })
  const byId = new Map(items.map(item => [item.id, item]))
  // 步骤引用同一份用量和替代项，火候、时间与刀工尺寸保持原方数值。
  const fill = (instruction: string) => instruction.replace(/\{([a-z-]+)(?::(name|amount))?\}/g, (token, id, field) => {
    const item = byId.get(id)
    if (!item) return token
    if (field === 'name') return item.stepName
    if (field === 'amount') return item.amountLabel
    return item.stepName + ' ' + item.amountLabel
  })
  const steps = recipe.steps.map(step => ({
    title: step.title,
    instructions: [step.instructions, ...(step.optionalInstructions ?? [])
      .filter(instruction => !byId.get(instruction.item)?.skipped).map(instruction => instruction.text)].map(fill).join('')
  }))
  const remaining = items.filter(item => !item.ready && !item.skipped)
  const visible = onlyPending ? remaining : items
  const groups = (Object.entries(headings) as [PreparationItem['group'], string][])
    .map(([key, title]) => ({ key, title, items: visible.filter(item => item.group === key) }))
    .filter(group => group.items.length)
  return {
    items, groups, steps, onlyPending, servings: current.servings,
    canDecrease: current.servings > minServings, canIncrease: current.servings < maxServings,
    largeBatch: current.servings > 4,
    totalCount: items.filter(item => !item.skipped).length,
    readyCount: items.filter(item => item.ready).length,
    pendingRequired: remaining.filter(item => item.required).length
  }
}
