# Mobile QA Matrix

This document defines the strict QA testing matrix for Wordwitch 2 targeting mobile form factors. 

## 1. Device Support Tiers

### Tier 1 (Golden Devices)
- iPhone 13 Pro (1170x2532) / iOS 16
- iPhone SE 2nd Gen (750x1334) / iOS 15
- Samsung Galaxy S21 (1080x2400) / Android 12
- Google Pixel 7 (1080x2400) / Android 13
*Goal:* 60fps stable, 0 UI clipping, instant touch response.

### Tier 2 (Minimum Spec)
- iPhone 8 (750x1334) / iOS 14
- Samsung Galaxy S8 (1440x2960) / Android 9
*Goal:* 30fps stable, no crashes on memory spikes.

## 2. Layout and Safe Area Matrix

Godot UI anchors must be bound to the OS safe area, NOT the raw viewport. The following extreme ratios must be tested using Godot's safe area simulator:

| Aspect Ratio | Device Example | Risk Area | QA Checklist |
| :--- | :--- | :--- | :--- |
| **16:9** | iPhone SE, Pixel 4a | Vertical crunch | Ensure combat hand doesn't overlap the spell slot. |
| **19.5:9** | iPhone 13 | Notch / Dynamic Island | Ensure Enemy HP bar doesn't clip under notch. |
| **20:9** | Galaxy S21 | Extreme verticality | Ensure background color rect fills the void. |
| **21:9** | Sony Xperia | Super tall | Verify no visual artifacts at top/bottom edges. |
| **iPad/Tablet** | iPad Pro | Letterboxing / Pillarboxing | Game is strictly designed for portrait phones. Must pillarbox horizontally. |

## 3. Touch Matrix

All interactable elements must conform to these touch thresholds:

| Element | Target | Minimum Hitbox (dp) | Padding |
| :--- | :--- | :--- | :--- |
| **Letter Tile** | Rapid taps/drags | 48x48 | 4dp gap |
| **Cast Button** | High-tension | 64x64 | N/A |
| **End Turn** | Requires intent | 48x48 | Away from Cast |
| **Settings** | Rare tap | 44x44 | Top right safe |

## 4. Performance Gates (Headless / Physical)

Because we operate predominantly in headless for CI/CD, the following tests are defined for local builds:
- **Dictionary Load:** Cold start to fully initialized `dict.bin` must take < 50ms on Tier 1.
- **Garbage Collection:** Drawing 100 tiles rapidly must not cause a GC stutter > 16ms (1 frame drop).
- **Overdraw:** Background layer + enemy art + UI must not exceed 3 layers of overdraw.
- **Battery Impact:** Target 60fps cap with dynamic throttling down to 30fps during `MAP_IDLE`.

## 5. Automation End-to-End Run
M1 and M2 laid the ground for headless automation. A full headless playthrough must run on Jenkins/GitHub Actions simulating 100 combat turns with random tile selections without crashing to validate memory leak absence.
