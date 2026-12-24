---
topic: spec
feature: shopping-list
status: approved
approved: 2026-12-02
---
# Spec: tick off the shopping list

## Problem Statement
People lose their place in the shop.

## Solution
Each item can be ticked, and stays ticked.

## User stories

1. **Tick an item.** As a shopper, I want to tick an item, so that I know it's in the basket.
   - Given milk on the list, when I tap it, then it's crossed out.
2. **Kept after a reload.** As a shopper, I want ticks to stay, so that a locked phone loses nothing.

## Implementation decisions
- The ticks are saved with the list.

## Testing decisions
- Test what the shopper sees.

## Out of scope
- Sharing a list.
