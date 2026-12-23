# CampusConnect project report

## Abstract

CampusConnect centralizes participation in campus life and personal academic planning. Its React workspace connects to an Express API backed by MongoDB. It supports students, club coordinators, and administrators with different data access and management responsibilities.

## Problem and objectives

Campus event information, coursework, club communications, and campus notices often live in separate channels. The project provides a searchable campus directory and an account-specific workspace. Its engineering objectives are persistent workflows, least-privilege access, concurrent event registration, meaningful database analytics, and a reproducible demonstration.

## Scope and functional requirements

A student can maintain a profile, join clubs, register for events, submit and bookmark resources, create private assignments, view a calendar, report lost or found items, and submit or review claims. A coordinator can manage assigned clubs and their events and announcements. An administrator can assign roles, moderate content, review contact messages, and inspect platform activity.

## Non-functional requirements

The interface supports keyboard use, responsive layouts, visible loading and error states, and light or dark presentation. The server enforces ownership and role checks, restricts inputs, and uses transaction-based consistency across collections. The development seed uses fictional records and is separate from deployment.

## Technical challenges

Event registration updates capacity, the registration record, and its notification together. MongoDB transaction conflicts can trigger retries, so checks run inside the transaction. Route-level access combines user roles with club scope. Expiry and user-specific assignment reminders rely on server time, and the calendar converts stored timestamps to browser-local dates for presentation.

## Verification and future work

Read the [test report](TEST_REPORT.md) and [submission audit](SUBMISSION.md) for verified results and remaining acceptance work. Future scope includes campus single sign-on, email verification, institutional calendar synchronization, and a preferences system for subscription channels.
