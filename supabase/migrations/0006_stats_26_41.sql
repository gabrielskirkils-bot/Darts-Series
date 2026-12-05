-- Phase 2 (TV): count visits of exactly 26 and 41 per player and tournament.
-- Busts and checkouts don't count. New columns go at the end so the view can be replaced.

create or replace view public.player_tournament_stats
with (security_invoker = true) as
with v as (
  select
    m.tournament_id,
    case when vi.player = 0 then m.p1 else m.p2 end as player_id,
    vi.match_id, vi.leg_no, vi.score, vi.darts, vi.darts_at_double, vi.bust, vi.is_checkout,
    row_number() over (partition by vi.match_id, vi.leg_no, vi.player order by vi.seq) as visit_in_leg
  from public.visits vi
  join public.matches m on m.id = vi.match_id
  where m.status = 'done'
),
won_legs as (
  select tournament_id, player_id, match_id, leg_no, sum(darts) as leg_darts
  from v
  group by tournament_id, player_id, match_id, leg_no
  having bool_or(is_checkout)
)
select
  v.tournament_id,
  v.player_id,
  sum(case when v.bust then 0 else v.score end)                                  as points,
  sum(v.darts)                                                                   as darts,
  sum(case when v.visit_in_leg <= 3 and not v.bust then v.score else 0 end)      as first9_points,
  sum(case when v.visit_in_leg <= 3 then v.darts::integer else 0 end)            as first9_darts,
  count(*) filter (where not v.bust and v.score = 180)                           as t180,
  count(*) filter (where not v.bust and v.score between 140 and 179)             as t140,
  count(*) filter (where not v.bust and v.score between 100 and 139)             as t100,
  coalesce(max(v.score) filter (where v.is_checkout), 0)                         as highest_checkout,
  count(*) filter (where v.is_checkout)                                          as checkouts,
  sum(v.darts_at_double)                                                         as darts_at_double,
  (select min(w.leg_darts) from won_legs w
    where w.tournament_id = v.tournament_id and w.player_id = v.player_id)       as best_leg_darts,
  count(*) filter (where not v.bust and not v.is_checkout and v.score = 26)      as t26,
  count(*) filter (where not v.bust and not v.is_checkout and v.score = 41)      as t41
from v
group by v.tournament_id, v.player_id;
