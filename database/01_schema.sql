-- =====================================================================
-- 01_schema.sql  ·  Cheatchecker (Online Quiz Platform with Automated
-- Cheating Detection)  ·  CS431L Advance Database Management Systems Lab
--
-- Extensions, custom schemas and ENUM types.
-- Run order: 01 -> 02 -> 03 -> 04 -> 05 (structure), then 06 (demo data).
-- =====================================================================

-- Text-similarity engine
create extension if not exists pg_trgm;        -- similarity(), gin_trgm_ops
create extension if not exists fuzzystrmatch;  -- levenshtein()

-- public    : app-facing tables and RPC functions
-- audit     : internal log of who did what
-- analytics : reporting views for the Reports and Analytics pages
create schema if not exists audit;
create schema if not exists analytics;

-- Fixed value lists used by the tables
create type public.user_role      as enum ('teacher', 'student', 'admin');
create type public.question_kind  as enum ('mcq', 'text');
create type public.attempt_status as enum ('in_progress', 'submitted');
create type public.flag_status    as enum ('pending', 'confirmed', 'dismissed');
create type public.appeal_status  as enum ('open', 'accepted', 'rejected');
