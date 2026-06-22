# Frontend Engineering Master Checklist

## (Frontend Engineer → Senior Engineer → Frontend Architect)

---

# Level 1 — Frontend Engineer

## 1. Requirements & Planning

### Business Understanding

-  Understand business requirements.
    
-  Understand user expectations.
    
-  Review acceptance criteria.
    
-  Identify user personas.
    
-  Define user journeys.
    
-  Define success metrics.
    
-  Identify edge cases.
    

### UI/UX Review

-  Review designs carefully.
    
-  Verify responsive requirements.
    
-  Verify accessibility requirements.
    
-  Understand animations and interactions.
    
-  Verify supported browsers.
    

### State Planning

-  Identify Loading States.
    
-  Identify Error States.
    
-  Identify Empty States.
    
-  Identify Success States.
    
-  Identify Offline States.
    

### Technical Planning

-  Define component structure.
    
-  Define state management strategy.
    
-  Define API integration strategy.
    
-  Identify reusable components.
    

---

# 2. Project Structure

## Folder Organization

-  Follow a consistent folder structure.
    
-  Separate UI and business logic.
    
-  Keep components modular.
    
-  Keep files maintainable.
    
-  Organize by features when possible.
    

## Architecture

-  Feature-based architecture.
    
-  Shared component library.
    
-  Clear module boundaries.
    

---

# 3. Code Quality

## Clean Code

-  Meaningful component names.
    
-  Meaningful variable names.
    
-  Meaningful file names.
    
-  Follow DRY principles.
    
-  Keep functions small.
    
-  Avoid giant components.
    
-  Avoid deeply nested conditions.
    
-  Remove dead code.
    
-  Follow consistent naming conventions.
    

## Component Design

-  Single Responsibility Principle.
    
-  Components are reusable.
    
-  Components are predictable.
    
-  Components are testable.
    

---

# 4. Type Safety

## TypeScript

-  Avoid using any.
    
-  Define interfaces.
    
-  Define types.
    
-  Type API responses.
    
-  Type component props.
    
-  Type hooks.
    
-  Type global state.
    

---

# 5. Component Development

## Props

-  Props are typed.
    
-  Props are documented.
    
-  Props are minimal.
    

## State

-  State is necessary.
    
-  State is localized.
    
-  Avoid duplicated state.
    

## Rendering

-  Proper conditional rendering.
    
-  Proper list keys.
    
-  Avoid unnecessary rerenders.
    

## Composition

-  Avoid prop drilling.
    
-  Use composition patterns.
    
-  Maintain predictable behavior.
    

---

# 6. State Management

## Local State

-  useState used appropriately.
    
-  useReducer used for complex flows.
    

## Global State

-  Global state minimized.
    
-  Redux only when necessary.
    
-  State normalization applied.
    

## Server State

-  React Query strategy.
    
-  Cache strategy.
    
-  Revalidation strategy.
    
-  Retry strategy.
    
-  Stale data handling.
    

---

# 7. API Layer

## API Integration

-  API abstraction layer.
    
-  Request interceptors.
    
-  Response interceptors.
    
-  Retry mechanisms.
    

## UX Handling

-  Loading states handled.
    
-  Error states handled.
    
-  Empty states handled.
    
-  Success states handled.
    
-  Offline states handled.
    

---

# 8. Forms

## Validation

-  Required field validation.
    
-  Email validation.
    
-  Password validation.
    
-  File validation.
    
-  Custom validation rules.
    

## UX

-  Clear validation messages.
    
-  Disable submit during submission.
    
-  Loading feedback.
    
-  Success feedback.
    

---

# 9. Security

## Frontend Security

-  Never expose secrets.
    
-  Never expose API keys.
    
-  CSP configured.
    
-  XSS prevention.
    
-  CSRF mitigation.
    
-  Sanitize user input.
    
-  Sanitize HTML.
    
-  Avoid dangerouslySetInnerHTML.
    

## Authentication

-  Session handling.
    
-  Token expiration handling.
    
-  Refresh token flow.
    
-  Route guards.
    
-  Logout clears sensitive data.
    

---

# 10. Performance

## Rendering

-  Avoid unnecessary renders.
    
-  React.memo where appropriate.
    
-  useMemo where appropriate.
    
-  useCallback where appropriate.
    

## Bundles

-  Code splitting.
    
-  Lazy loading.
    
-  Dynamic imports.
    
-  Tree shaking.
    
-  Remove unused dependencies.
    

## Images

-  Compress images.
    
-  Use WebP/AVIF.
    
-  Lazy loading.
    
-  Responsive images.
    

---

# 11. Accessibility

## WCAG Compliance

-  Semantic HTML.
    
-  Labels for forms.
    
-  Keyboard navigation.
    
-  Screen reader support.
    
-  Focus management.
    
-  ARIA labels.
    
-  Color contrast.
    
-  Alt text.
    

---

# 12. Responsive Design

## Devices

-  Mobile.
    
-  Tablet.
    
-  Desktop.
    
-  Large screens.
    
-  Ultra-wide monitors.
    

## Layout Validation

-  No horizontal scrolling.
    
-  No broken layouts.
    
-  Images scale correctly.
    
-  Typography scales correctly.
    

## Network Conditions

-  Slow 3G.
    
-  Offline.
    
-  Poor connectivity.
    

---

# 13. Error Handling

## UX

-  Graceful error handling.
    
-  Friendly error messages.
    
-  Retry functionality.
    

## React

-  Error boundaries.
    
-  Fallback UI.
    

---

# 14. Testing

## Unit Testing

-  Components tested.
    
-  Hooks tested.
    
-  Utilities tested.
    

## Integration Testing

-  User flows tested.
    
-  Form submissions tested.
    
-  API interactions tested.
    

## E2E Testing

-  Authentication flow.
    
-  Checkout flow.
    
-  Critical business flows.
    

---

# 15. Monitoring & Analytics

## Monitoring

-  Frontend error tracking.
    
-  Crash monitoring.
    
-  Performance monitoring.
    

## Analytics

-  User interaction tracking.
    
-  Event tracking.
    
-  Funnel tracking.
    
-  Conversion tracking.
    

---

# 16. SEO

## Technical SEO

-  Page titles.
    
-  Meta descriptions.
    
-  Open Graph.
    
-  Structured data.
    
-  Sitemap.
    
-  Robots.txt.
    

## Performance

-  Good Core Web Vitals.
    
-  Fast page load.
    
-  Optimized assets.
    

---

# 17. Git & Delivery

## Before Commit

-  Application builds.
    
-  Lint passes.
    
-  Tests pass.
    
-  No console logs.
    
-  No commented code.
    
-  No secrets committed.
    

---

# Level 2 — Frontend Architect

---

# 18. Frontend Architecture

## Architecture Decisions

-  SPA vs SSR vs SSG vs ISR decision documented.
    
-  Rendering strategy documented.
    
-  State strategy documented.
    
-  Folder structure scalable.
    

## Scalability

-  Can support multiple teams.
    
-  Design system enforced.
    
-  Shared UI library established.
    
-  Clear ownership boundaries.
    

---

# 19. Design System

## Foundations

-  Color tokens.
    
-  Typography tokens.
    
-  Spacing tokens.
    
-  Elevation tokens.
    

## Component Systems

-  Button system.
    
-  Form system.
    
-  Modal system.
    
-  Table system.
    
-  Notification system.
    

---

# 20. Performance Architecture

## Core Web Vitals

-  LCP optimized.
    
-  CLS optimized.
    
-  INP optimized.
    
-  TTFB monitored.
    

## Advanced Rendering

-  Server Components evaluated.
    
-  Suspense boundaries.
    
-  Streaming strategy.
    

## Bundle Governance

-  Bundle analysis.
    
-  Bundle budgets defined.
    
-  Dependency audits.
    

---

# 21. Internationalization

## Localization

-  Multiple languages.
    
-  Date formatting.
    
-  Currency formatting.
    
-  Timezone support.
    

## RTL

-  RTL support verified.
    

---

# 22. Observability

## Monitoring

-  Error monitoring.
    
-  Session replay.
    
-  Performance monitoring.
    

## Analytics

-  Business KPIs tracked.
    
-  Funnel analysis available.
    
-  User journeys observable.
    

---

# 23. CI/CD

## Pull Request Checks

-  Linting.
    
-  Type checking.
    
-  Unit tests.
    
-  Integration tests.
    
-  Build verification.
    

## Deployment

-  Preview deployments.
    
-  Canary releases.
    
-  Rollback strategy.
    
-  Feature flags.
    
-  Kill switches.
    

---

# 24. Production Readiness

## Final Verification

-  Lighthouse > 90.
    
-  Accessibility > 90.
    
-  Performance > 90.
    
-  No console errors.
    
-  No TypeScript errors.
    
-  No ESLint errors.
    

---

# Frontend Gold Standard Review

## Feature Review

-  Loading State implemented.
    
-  Error State implemented.
    
-  Empty State implemented.
    
-  Success State implemented.
    
-  Responsive State implemented.
    
-  Accessibility State implemented.
    
-  Security reviewed.
    
-  Performance reviewed.
    
-  Test coverage adequate.
    

## Maintainability

-  Component reusable.
    
-  Code easy to maintain.
    
-  Another developer can understand it in 6 months.
    

---

# Frontend Architect Final Questions

-  Can this handle 1 million users?
    
-  Can this handle slow networks?
    
-  Can this handle API failures?
    
-  Can this handle slow devices?
    
-  Can this be maintained by 20 developers?
    
-  Can a new engineer understand it within one week?
    
-  Is every user interaction observable?
    
-  Is every critical flow tested?
    
-  Is rollback possible within minutes?
    
-  Is this production-grade?