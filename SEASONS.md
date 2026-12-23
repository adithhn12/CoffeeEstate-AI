# CoffeeEstateAI harvest season guide

Start the API on port 8001 and the frontend on 5173 as described in the README. New tables are created during API startup. Keep a backup of your estate database and uploads before upgrading. Existing records remain in history. Opening a season starts a new reporting period without retroactively assigning previous operations or photos. The server's local date defines the estate workday. Set the host timezone to the estate timezone.

## Plan the season

1. Register the estate and its sections. Add workers and record attendance. If you have older operations in progress, finish them before opening the season.
2. Open **Season Book** and set a name, a gross cherry target in kg, planning days, a photo goal and an early monitoring interval. Set productivity to zero to use recorded section kg divided by reported worker-days. A positive entry sets a planning assumption for this season.
3. Use **Calendar** to reserve daily headcount. The calendar checks registered active workers, marked absence and leave, and other scheduled reservations. Rescheduling preserves the earlier plan. Confirm actual assignments in Labour Optimisation. A reservation does not assign named people or start an operation.
4. Review **Dashboard** for due samples, upcoming work, today's gross picking and booked costs. The season card covers the current season. Older estate reports retain their full history.

## Sample and decide

During an active season, upload photos together or separately. Location names are optional. Sample different plants and avoid overlapping photos because repeated images count again. Only fresh photos since the season opened or the last picking cycle ended count toward the minimum.

The section pools cherry counts across these photos, so dense photos carry more weight. The spread is the highest minus the lowest photo ripe share. Check additional locations when photos disagree. The default three photos are an operational setting, without a statistical guarantee of coverage. A photo's maturity stage describes the visible sample. Use the current section decision and field inspection for staffing.

Ripe share excludes obscured fruit. Yellow Bourbon uses yellow fruit as ripe. Other varieties use red. The development score adds half of yellow for red-ripening varieties. Brown fruit adds no maturity credit. At 15% brown the system flags a quality review. Treat these settings as planning assumptions. No photo establishes plant yield, sugar concentration or processing grade. Assess mixed varieties separately where possible.

Use **Settings** to set freshness and the section picking threshold. In a season, early checks below 25% ripe use the chosen interval, approaching sections use two days and other monitoring checks use one day. Expiry can bring a check forward. Samples before a completed picking cycle cannot establish readiness for the next cycle.

## Pick and weigh

1. In **Harvest Operations**, save the section target for planning. Choose **Labour Optimisation** and review eligibility. With remaining kg and a productivity rate, the crew limit is the remaining kg divided by kg per worker-day and planning days, rounded up. The planner uses acreage when those inputs are missing. It distributes available headcount proportionally and leaves surplus workers unassigned once all limits are reached. These estimates assume a full shift per present worker, including people marked half-day. Review shorter shifts manually.
2. Confirm the assignments and start the operation. A manual exception should document field observations. Pause releases the crew. Return a paused operation to planning before reallocating. A target saved in error can be withdrawn before picking starts.
3. Record one daily log per operation with gross kg and hours. The suggested crew uses current assignments with attendance for the selected date. Unmarked workers are assumed present. For backdated work or transfers, verify and explain corrections in notes. Reverse incorrect logs before completing the cycle and before linking lots or tickets.
4. Complete the picking cycle to release workers. Sample again before another picking pass. Finish the section only when no further picking is planned for the season.

## Reconcile and close

- **Picking & wages** links tickets to weighed logs. Select a picker for daily pay, per-kg pay or base plus per-kg pay. Group tickets record one total for the selected group. Individual productivity excludes group weights. Use actual agreed amounts, verify them before approval, and mark paid only after payment elsewhere. The ledger records estimates and external payments. It does not transfer money, calculate deductions or handle statutory payroll.
- **Expenses** records non-wage costs by section. Cost per kg includes pending, approved and paid tickets once each, plus expenses, divided by gross picked kg. Missing entries understate cost.
- **Lots & dispatch** uses picking date and section. Record gross kg, rejection weight, grade and unique lot code. Dispatch accepted kg in one or more deliveries. Reverse incorrect dispatches before reversing their lot. Reversals retain a reason. Paid tickets are locked.
- Finish scheduled work, complete cycles and finish all sections. Reconcile all picked kg into lots, then dispatch accepted quantities. When using wage tickets, account for every picked kg and settle all tickets. Review missing expenses and external wages before permanently archiving the season. **Compare** shows archived totals and exports a section CSV.
- Set DEMO_MODE=true only for a dedicated demonstration database. Normal startup skips sample seeding.

![Season Book with test estate data](evaluation/season-book.png)
