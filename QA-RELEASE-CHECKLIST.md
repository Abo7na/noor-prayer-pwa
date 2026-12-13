# Zad Al-Muslim — Release QA Checklist

This checklist separates source/build checks from real-device acceptance. Do not mark a device test complete based only on a successful Cloudflare build.

## 1. Automated / repository checks

- [ ] Cloudflare Workers build succeeds for the exact PR head commit.
- [ ] No failed GitHub checks remain.
- [ ] Review the final PR diff against `main`.
- [ ] Confirm the default adhan asset exists and is served with an audio content type.
- [ ] Confirm the service-worker core assets all return successfully.
- [ ] Confirm no unexpected secrets, tokens, or personal data are committed.

## 2. Prayer times — Android device

- [ ] First launch asks for location permission and handles allow/deny gracefully.
- [ ] Manual city search works when location permission is denied.
- [ ] Changing calculation method refreshes the schedule.
- [ ] Changing Asr school refreshes the schedule.
- [ ] Selecting a city in a different time zone from the phone keeps countdowns and adhan alerts aligned with the selected city's time zone.
- [ ] Prayer date rollover and daylight-saving transitions are checked for the selected city.
- [ ] The next-prayer label and countdown match the displayed schedule.
- [ ] Refresh and a new city search do not allow an older request to overwrite the latest selection.
- [ ] With network disabled, only a same-day cache matching coordinates and calculation settings is shown.
- [ ] After local midnight, the app requests the new day's timings.

## 3. Adhkar — persistence and stage flow

- [ ] Morning and evening groups display one active stage at a time.
- [ ] The counter cannot exceed the required count.
- [ ] The completion action remains disabled until the required count is reached.
- [ ] Confirming a stage locks it and advances to the next stage.
- [ ] Reloading the app preserves the current stage and count for that day.
- [ ] Switching groups and returning preserves each group's progress independently.
- [ ] Each post-prayer session (Fajr, Dhuhr, Asr, Maghrib, Isha) has separate progress.
- [ ] Fajr and Maghrib apply the three-repeat target to the three short surahs.
- [ ] Restart is available only after the group is complete and resets that group only.
- [ ] Legacy progress migration preserves completed counts without assigning them to unrelated adhkar.

## 4. Adhan — real-device checks

- [ ] The default Sheikh Yasser Al-Dosari audio plays from the test button.
- [ ] Each prayer can be independently enabled or disabled.
- [ ] Volume control affects the actual audio.
- [ ] The selected audio can be tested after a fresh app launch.
- [ ] A custom audio file is validated, saved locally, survives reload, and can be removed.
- [ ] The default audio is downloaded and stored locally when online.
- [ ] With network disabled after a successful download, the default adhan still plays.
- [ ] A prayer alert is not played twice during the same prayer window.
- [ ] Permission/autoplay restrictions are explained clearly to the user.
- [ ] Confirm the stated limitation that browser timers/audio are not guaranteed after the app is closed.

## 5. PWA / offline

- [ ] Install prompt or browser "Add to Home Screen" works.
- [ ] App shell opens after a successful first online visit with network disabled.
- [ ] CSS, JavaScript, manifest, and icons load from cache.
- [ ] Optional audio cache failure does not block service-worker installation.
- [ ] A service-worker update does not leave the app on a broken mixed version.

## 6. Notifications

- [ ] Permission denied is handled without an uncaught error.
- [ ] Permission granted produces a test notification.
- [ ] Morning/evening reminder times and enabled states survive reload.
- [ ] A reminder is not duplicated on the same day.
- [ ] UI states clearly that reminders require the app to remain open; background delivery after closure is not guaranteed.

## Release gate

Do not merge PR #8 into `main` until:
1. The exact head commit has a successful Cloudflare build.
2. All available automated checks pass.
3. Sections 2–6 have been exercised on a real Android device.
4. Any failure is fixed and retested.
5. The final reviewer confirms the diff and the preview corresponds to the final head commit.

Record the tested device, Android version, browser, date, and commit SHA in the PR before approval.
