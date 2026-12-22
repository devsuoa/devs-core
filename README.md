# DEVS Website

[![Deploy](https://img.shields.io/github/actions/workflow/status/devsuoa/devs-core/deploy.yml?branch=main&label=deploy)](https://github.com/devsuoa/devs-core/actions/workflows/deploy.yml)
[![Last commit](https://img.shields.io/github/last-commit/devsuoa/devs-core)](https://github.com/devsuoa/devs-core/commits/main)
[![Commit activity](https://img.shields.io/github/commit-activity/m/devsuoa/devs-core)](https://github.com/devsuoa/devs-core/pulse)
[![Contributors](https://img.shields.io/github/contributors/devsuoa/devs-core)](https://github.com/devsuoa/devs-core/graphs/contributors)
[![Top language](https://img.shields.io/github/languages/top/devsuoa/devs-core)](https://github.com/devsuoa/devs-core)

This repository contains the source code for the **DEVS (Developers Society) website** and the API behind it:

- `apps/web`: the website, built with **React, TypeScript, Tailwind CSS, and Vite**
- `apps/api`: the **Java / Spring Boot** API, the only thing that reads and writes the database
- `db`: database migrations, applied by Flyway in CI

Everything merged into `main` goes live on [dev.devsuoa.org](https://dev.devsuoa.org).

The project follows a component-first approach with shared design and development guidelines to ensure consistency across the site.

## Documentation

Find all documentation, including a setup guide in the [Knowledge Base](kb/home.md).

## Architecture

[![Architecture diagram](https://gitdiagram.com/diagram-badge.svg)](https://gitdiagram.com/devsuoa/devs-core?utm_source=readme&utm_medium=badge)

An interactive diagram of the repo, drawn by GitDiagram. For every website file and what it
imports, see the [dependency graph](kb/assets/dependency-graph.svg) (`pnpm graph` updates it).

## By the Numbers

|       Website code        |      API code      |         Tests          | API endpoints | Pages | Migrations | Docs |
| :-----------------------: | :----------------: | :--------------------: | :-----------: | :---: | :--------: | :--: |
| 15.5k lines of TypeScript | 4.3k lines of Java | 363 (102 web, 261 API) |      57       |  29   |     17     |  30  |

189 commits and 40 merged pull requests since October 2025. Counted in December 2026.
