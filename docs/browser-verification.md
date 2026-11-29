# Multi-file browser verification

Fifteen combinations of temporary files went through the browser's file
inputs. Four clean configurations passed, nine produced the expected
findings, and two produced the expected input errors. Checks made zero network
requests after the initial page load. The private test value stayed out of the report.

## Expected and observed

| Files or condition | Verified browser response |
| --- | --- |
| Clean API template and settings | Pass |
| Worker template, settings, and faulty override | Override reports duplicate `MODE` on lines 1 and 3, blank `QUEUE` on line 2, and unexpected `EXTRA` on line 4 |
| Worker with corrected override | Pass |
| Duplicate in base with a clean override | Duplicate `PORT` stays attributed to base lines 1 and 2 |
| Case mismatch with strict keys | Missing `API_KEY` points to template line 1 and unexpected `api_key` points to settings line 1 |
| Missing key after a quoted multiline value | `TOKEN` points to its declaration on template line 4, skipping text inside the quoted value |
| Malformed line 2 in all three files | Three syntax findings, one for each filename |
| Cycle introduced by an override | Both cycle members reported on their respective override lines |
| UTF-8 BOM, CRLF, quoted multiline value, and accented text | Pass |
| Blank override breaks a base reference | Unresolved `URL` on settings line 1 and blank `HOST` on override line 1 |
| Empty template | Empty-template finding |
| Invalid UTF-8 in the override | Encoding error identifying the override |
| Settings file exactly 256 KiB | Pass |
| Settings file one byte over the limit | Size error identifying the settings file |
| One key repeated 2,000 times | One duplicate finding with all 2,000 line numbers accessible |

## Issues found and fixed

- A previous override could carry into the next comparison. **Remove override**
  now clears that input and its report. Rerunning the same worker base and
  template then passes. The test verifies both original file selections survive.
- Findings used generic file roles. Every file-based finding now shows the
  selected filename alongside its role, including when all three files have an
  error on the same line number.
- Rendering all duplicate line numbers at once made one finding roughly
  2,349 CSS pixels tall on the previous desktop UI. On the same 1,240-pixel
  viewport the updated desktop row measured 118 pixels. Expanding it returns
  the entire ordered list.

Selecting the duplicate `PORT` finding highlights both settings lines. Keyboard
selection of the missing `MODE` highlights its template declaration. At 320 CSS
pixels, the selected finding shows the excerpt inline. Both sample files are
available through **Show files**. Selecting **Corrected** clears the findings
and highlights. The file-based checks exercise each finding's masked preview.

## Reproduce

Run `npm run test:browser` with Node.js 22+ and Chrome or Edge installed. Set
`CHROME_BIN` to the browser executable if it is outside the detected paths.
The runner starts the local checker, creates temporary dummy files and an isolated
browser profile, and removes them on exit. To check a deployed build, set
`DEVKIT_DEMO_VERIFY_URL` to its public URL before running the same command.

The [fixtures](../scripts/browser-cases.js) specify expected keys, roles, and
lines independently of the checker. The [runner](../scripts/verify-browser.js)
compares those expectations with the visible report. It checks layout at
320, 390, 768, and 1,240 CSS pixels. Browser coverage is Chromium, including
emulated mobile viewports. The fixture policies are the settings offered in
the browser UI; the CLI policy suite runs separately.
