"""Local, explainable spending suggestions based on recorded expenses."""
from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP

from .models import Expense
from .schemas import CategorySummary, SpendingInsight


def spending_insights(
    categories: list[CategorySummary], expenses: list[Expense]
) -> list[SpendingInsight]:
    if not expenses:
        return []

    insights = []
    over_budget = sorted(
        (c for c in categories if c.period_budget > 0 and c.remaining < 0),
        key=lambda c: c.remaining,
    )
    for category in over_budget[:2]:
        insights.append(SpendingInsight(
            title=f"Review your {category.category_name} budget",
            detail="Spending exceeded the budget for this period. Review the transactions "
                   "in this category and decide which purchases could wait.",
        ))

    without_limit = sorted(
        (c for c in categories if c.period_budget == 0 and c.total_spent > 0),
        key=lambda c: c.total_spent, reverse=True,
    )
    if without_limit:
        category = without_limit[0]
        insights.append(SpendingInsight(
            title=f"Set a limit for {category.category_name}",
            detail="This category has spending and no monthly limit. Set a limit in Budgets "
                   "if you want to compare future spending against a target.",
        ))

    names = {c.category_id: c.category_name for c in categories}
    groups: dict[tuple[int, str], list[Expense]] = defaultdict(list)
    for expense in expenses:
        name = " ".join(expense.description.casefold().split())
        groups[(expense.category_id, name)].append(expense)
    repeated = [group for group in groups.values() if len(group) >= 2]
    if repeated:
        group = max(repeated, key=lambda g: sum(Decimal(str(e.amount)) for e in g))
        description = group[0].description
        category = names.get(group[0].category_id, "this category")
        insights.append(SpendingInsight(
            title=f"Review repeated purchases: {description}",
            detail=f"You recorded this description {len(group)} times in {category}. "
                   "Check whether a less expensive option or fewer purchases would fit your needs.",
        ))

    ranked = sorted(categories, key=lambda c: c.total_spent, reverse=True)
    if ranked and ranked[0].total_spent > 0:
        category = ranked[0]
        total = sum(Decimal(str(c.total_spent)) for c in categories)
        share = round(Decimal(str(category.total_spent)) / total * 100) if total else 0
        estimate = (Decimal(str(category.total_spent)) * Decimal("0.10")).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )
        insights.append(SpendingInsight(
            title=f"Explore savings in {category.category_name}",
            detail=f"This category represents {share}% of recorded spending. "
                   "If some purchases are optional, consider reducing that portion of your spending.",
            potential_savings=float(estimate),
        ))
    return insights
