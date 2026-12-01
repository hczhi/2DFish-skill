import type { Migration } from '../migrator.js';
import { migration_001 } from './001_add_user_id_columns.js';
import { migration_002 } from './002_add_role_and_quota.js';
import { migration_003 } from './003_add_token_scopes.js';
import { migration_004 } from './004_home_content.js';
import { migration_005 } from './005_seed_home_content.js';
import { migration_006 } from './006_seo_config.js';
import { migration_007 } from './007_discover_articles.js';
import { migration_008 } from './008_article_recommendations.js';
import { migration_009 } from './009_page_views.js';
import { migration_010 } from './010_seo_locale.js';
import { migration_011 } from './011_module_tokens.js';
import { migration_012 } from './012_discover_topics.js';
import { migration_013 } from './013_token_version.js';
import { migration_014 } from './014_ad_slots.js';
import { migration_015 } from './015_ad_slot_height.js';
import { migration_016 } from './016_discover_admin_module.js';
import { migration_017 } from './017_ui_review.js';
import { migration_018 } from './018_ui_review_pro_mode.js';
import { migration_019 } from './019_tender_system.js';
import { migration_020 } from './020_tender_home_module.js';
import { migration_021 } from './021_tender_ai_fields.js';
import { migration_022 } from './022_tender_keyword_pool.js';
import { migration_023 } from './023_tender_content_hash.js';
import { migration_024 } from './024_tender_status.js';
import { migration_025 } from './025_tender_user_feedback.js';
import { migration_026 } from './026_performance_indexes.js';
import { migration_027 } from './027_xhs_scoring.js';
import { migration_028 } from './028_xhs_home_module.js';
import { migration_029 } from './029_xhs_weights.js';
import { migration_030 } from './030_skill_registry.js';
import { migration_031 } from './031_skill_files.js';
import { migration_032 } from './032_seed_more_skills.js';
import { migration_033 } from './033_user_writing_skills.js';
import { migration_034 } from './034_sdk_keys.js';
import { migration_035 } from './035_tender_feishu.js';
import { migration_036 } from './036_refresh_writing_style.js';
import { migration_037 } from './037_refresh_ai_detection.js';
import { migration_038 } from './038_refresh_skills_genre.js';
import { migration_039 } from './039_xhs_writer.js';
import { migration_040 } from './040_seed_xhs_structure_skill.js';
import { migration_041 } from './041_ai_providers.js';
import { migration_042 } from './042_ai_logs_full_bodies.js';
import { migration_043 } from './043_tender_user_platforms.js';
import { migration_044 } from './044_tender_module_config.js';
import { migration_045 } from './045_tender_bitable.js';
import { migration_046 } from './046_tender_bitable_all.js';
import { migration_047 } from './047_tender_bitable_sync_fix.js';
import { migration_048 } from './048_tender_company_profile.js';
import { migration_049 } from './049_jobs.js';
import { migration_050 } from './050_encrypt_secrets.js';
import { migration_051 } from './051_drop_dead_tables.js';
import { migration_052 } from './052_dedicated_ai_channel.js';
import { migration_053 } from './053_feishu_assistant.js';
import { migration_054 } from './054_feishu_assistant_home_module.js';
import { migration_055 } from './055_feishu_command_error_detail.js';
import { migration_056 } from './056_seed_feishu_intent_skill.js';
import { migration_057 } from './057_feishu_directory.js';
import { migration_058 } from './058_feishu_chats.js';
import { migration_059 } from './059_feishu_intent_supplement.js';
import { migration_060 } from './060_tender_extract_prompt_deadline.js';
import { migration_061 } from './061_tender_feishu_app_push.js';
import { migration_062 } from './062_per_app_ai_channel.js';
import { migration_063 } from './063_agent_skills.js';
// 064 曾经播一个内置技能 group-assistant（aily 版群助理），
// 已随该功能一起删除；067 负责把老库里那一行清掉。迁移号不复用。
import { migration_065 } from './065_normalize_base_url.js';
import { migration_066 } from './066_feishu_diary.js';
import { migration_067 } from './067_drop_seed_group_assistant.js';
import { migration_068 } from './068_feishu_project_tasks.js';
import { migration_069 } from './069_feishu_diary_record_origin.js';
import { migration_070 } from './070_feishu_task_base.js';
import { migration_071 } from './071_fix_szexgrp_detail_url.js';
import { migration_072 } from './072_task_base_gantt.js';
import { migration_073 } from './073_task_url_backfill.js';
import { migration_074 } from './074_cross_links.js';
import { migration_075 } from './075_tender_reject_reason.js';
import { migration_076 } from './076_consult_projects.js';
import { migration_077 } from './077_consult_messages.js';
import { migration_078 } from './078_consult_entry_body.js';
import { migration_079 } from './079_consult_sources.js';
import { migration_080 } from './080_consult_intake.js';
import { migration_081 } from './081_consult_ai_opportunities.js';
import { migration_082 } from './082_llm_relay_keys.js';
import { migration_083 } from './083_drop_failed_recommendations.js';
import { migration_084 } from './084_consult_sdk_keys.js';
import { migration_085 } from './085_consult_project_tenant.js';
import { migration_086 } from './086_consult_sdk_limits.js';
import { migration_087 } from './087_provider_no_thinking.js';
import { migration_088 } from './088_consult_stage_prompts.js';
import { migration_089 } from './089_ppt_decks.js';
import { migration_090 } from './090_ppt_assets.js';
import { migration_091 } from './091_ppt_pending_images.js';
import { migration_092 } from './092_ppt_page_setup.js';
import { migration_093 } from './093_ppt_deck_notes.js';
import { migration_094 } from './094_ppt_drop_ratio_problems.js';
import { migration_095 } from './095_ppt_page_eids.js';
import { migration_096 } from './096_ppt_deck_design.js';
import { migration_097 } from './097_ppt_page_veil.js';
import { migration_098 } from './098_ppt_plan_rev.js';
import { migration_099 } from './099_ppt_cdn_urls.js';
import { migration_100 } from './100_ppt_sdk_keys.js';
import { migration_101 } from './101_ppt_asset_tenant.js';
import { migration_102 } from './102_ppt_chart_bar_max.js';
import { migration_103 } from './103_ppt_disable_toc_layouts.js';
import { migration_104 } from './104_ppt_page_poster.js';
import { migration_105 } from './105_seed_ppt_outline_skill.js';
import { migration_106 } from './106_ppt_deck_decor.js';
import { migration_107 } from './107_ai_logs_reasoning.js';
import { migration_108 } from './108_ai_provider_no_thinking_form.js';
import { migration_109 } from './109_consult_runs.js';
import { migration_110 } from './110_consult_sources_auto.js';
import { migration_111 } from './111_consult_batches.js';
import { migration_112 } from './112_app_keys.js';
import { migration_113 } from './113_app_key_frozen.js';
import { migration_114 } from './114_home_key_apps.js';
import { migration_115 } from './115_recharge_codes.js';
import { migration_116 } from './116_home_seo_qiaonx.js';
import { migration_118 } from './118_home_broll.js';
import { migration_119 } from './119_home_explainer.js';
import { migration_120 } from './120_bp_reports.js';
import { migration_121 } from './121_seed_bp_consistency_skill.js';
import { migration_122 } from './122_seed_bp_revenue_skill.js';
import { migration_123 } from './123_seed_bp_industry_skill.js';
import { migration_124 } from './124_seed_bp_report_skills.js';
import { migration_125 } from './125_seed_bp_credit_skill.js';
import { migration_126 } from './126_bp_report_materials.js';
import { migration_127 } from './127_bp_report_attachments.js';
import { migration_128 } from './128_bp_third_party.js';
import { migration_129 } from './129_seed_bp_stage_rubrics.js';
import { migration_130 } from './130_bp_benchmarks.js';
import { migration_131 } from './131_seed_bp_p1_skills.js';
import { migration_132 } from './132_bp_pitch_sessions.js';
import { migration_133 } from './133_seed_bp_pitch_skill.js';
import { migration_134 } from './134_ai_log_failures.js';
import { migration_117 } from './117_broll_templates.js';

export const allMigrations: Migration[] = [
  migration_001,
  migration_002,
  migration_003,
  migration_004,
  migration_005,
  migration_006,
  migration_007,
  migration_008,
  migration_009,
  migration_010,
  migration_011,
  migration_012,
  migration_013,
  migration_014,
  migration_015,
  migration_016,
  migration_017,
  migration_018,
  migration_019,
  migration_020,
  migration_021,
  migration_022,
  migration_023,
  migration_024,
  migration_025,
  migration_026,
  migration_027,
  migration_028,
  migration_029,
  migration_030,
  migration_031,
  migration_032,
  migration_033,
  migration_034,
  migration_035,
  migration_036,
  migration_037,
  migration_038,
  migration_039,
  migration_040,
  migration_041,
  migration_042,
  migration_043,
  migration_044,
  migration_045,
  migration_046,
  migration_047,
  migration_048,
  migration_049,
  migration_050,
  migration_051,
  migration_052,
  migration_053,
  migration_054,
  migration_055,
  migration_056,
  migration_057,
  migration_058,
  migration_059,
  migration_060,
  migration_061,
  migration_062,
  migration_063,
  migration_065,
  migration_066,
  migration_067,
  migration_068,
  migration_069,
  migration_070,
  migration_071,
  migration_072,
  migration_073,
  migration_074,
  migration_075,
  migration_076,
  migration_077,
  migration_078,
  migration_079,
  migration_080,
  migration_081,
  migration_082,
  migration_083,
  migration_084,
  migration_085,
  migration_086,
  migration_087,
  migration_088,
  migration_089,
  migration_090,
  migration_091,
  migration_092,
  migration_093,
  migration_094,
  migration_095,
  migration_096,
  migration_097,
  migration_098,
  migration_099,
  migration_100,
  migration_101,
  migration_102,
  migration_103,
  migration_104,
  migration_105,
  migration_106,
  migration_107,
  migration_108,
  migration_109,
  migration_110,
  migration_111,
  migration_112,
  migration_113,
  migration_114,
  migration_115,
  migration_116,
  migration_117,
  migration_118,
  migration_119,
  migration_120,
  migration_121,
  migration_122,
  migration_123,
  migration_124,
  migration_125,
  migration_126,
  migration_127,
  migration_128,
  migration_129,
  migration_130,
  migration_131,
  migration_132,
  migration_133,
  migration_134,
];
