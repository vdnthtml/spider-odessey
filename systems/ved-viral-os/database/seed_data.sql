-- Ved Viral OS seed data

insert into creators (status, creator, creator_name, platform, tags, topic_tags, payload) values
('template','B2B growth operator','B2B growth operator who uses content as acquisition infrastructure','multi',array['template'],array['growth','content'], '{"copyable":"content infrastructure only"}'::jsonb);

insert into viral_pattern_cards (status, pattern_name, pattern_type, template, works_because, platform, tags, topic_tags, payload) values
('active','People think X, but the real game is Y.','hook','People think X, but the real game is Y.','Contrarian inversion shifts attention from surface to hidden mechanism.','multi',array['seed'],array['content'], '{}'::jsonb),
('active','This is not X. It is Y.','hook','This is not X. It is Y.','Sharp reframe with clean contrast and portable phrasing.','multi',array['seed'],array['content'], '{}'::jsonb),
('active','Nobody asked, but here’s what’s actually happening.','hook','Nobody asked, but here’s what’s actually happening.','Creates insider tension without pretending to have secret access.','multi',array['seed'],array['content'], '{}'::jsonb),
('active','Copy this, not that.','structure','Copy this, not that.','Forces attention from visible artifact to trust path/mechanism.','multi',array['seed'],array['distribution'], '{}'::jsonb),
('active','The visible layer vs the invisible layer.','structure','Visible layer vs invisible layer.','Maps what amateurs copy vs what operators study.','multi',array['seed'],array['systems'], '{}'::jsonb),
('active','Incentive map.','structure','Follow the incentive from actor to outcome.','Makes the audience feel smarter by seeing the hidden game.','multi',array['seed'],array['incentives'], '{}'::jsonb),
('active','Founder scar into lesson.','structure','Founder scar -> system lesson -> practical takeaway.','Turns lived proximity into useful judgment.','multi',array['seed'],array['founder'], '{}'::jsonb),
('active','Future belief.','series','What changes when the bottleneck moves?','Plants a belief about where leverage moves next.','multi',array['seed'],array['future'], '{}'::jsonb),
('active','Bullshit audit.','series','Audit the claim, incentive, proof, and distribution.','Separates signal from artificial credibility.','multi',array['seed'],array['credibility'], '{}'::jsonb),
('active','One thought I can’t stop thinking about.','hook','One thought I can’t stop thinking about: X.','Signals raw proximity and reflection.','multi',array['seed'],array['founder'], '{}'::jsonb);

insert into idea_cards (status, idea_key, core_idea, platform, score, tags, topic_tags, payload) values
('queued','day-1','Content is belief transfer.','multi',95,array['7-day-plan'],array['content','belief'], '{}'::jsonb),
('queued','day-2','Most AI startups are selling trust, not AI.','multi',93,array['7-day-plan'],array['ai','trust'], '{}'::jsonb),
('queued','day-3','Marketing teams will not disappear. Marketing coordination will.','multi',92,array['7-day-plan'],array['marketing','agents'], '{}'::jsonb),
('queued','day-4','The internet has too much artificial credibility.','multi',91,array['7-day-plan'],array['credibility'], '{}'::jsonb),
('queued','day-5','Rejection is data.','multi',89,array['7-day-plan'],array['founder','sales'], '{}'::jsonb),
('queued','day-6','Virality is not views. It is transmission.','multi',94,array['7-day-plan'],array['virality','distribution'], '{}'::jsonb),
('queued','day-7','AI agents should be licensed, not banned.','multi',88,array['7-day-plan'],array['ai-agents','policy'], '{}'::jsonb);
