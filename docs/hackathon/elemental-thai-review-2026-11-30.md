# Elemental: Thai copy review (2026-11-30)

The three-model review AGENTS.md asks for, on every `[TH-REVIEW]` line
students see in the Elemental bot and on the public island page (133 entries,
from `bot/src/elemental/copy/{common,join,teams,tester,canvas,powerup,report,bell,schedule}.ts`
and `components/hackathon/elemental/island/copy.ts`; staff-only lines left
out). Each reviewer saw the same packet, with an English context line per
entry, and the house rules (no em dashes, never น้อง/น้องๆ for students, keep
every placeholder and slash command).

| Reviewer | Job | Result |
|---|---|---|
| Antigravity (Gemini 4 Neon) | Natural Thai | 84 suggestions on 62 entries; 71 entries fine |
| Cursor | Proofreading | 4 errors, 129 entries fine |
| Codex (GPT 6.2 Sol) | Logic and term consistency | See "Codex" below |

**Applied** (two or more reviewers flagged the same line):

| ID | Where | Change |
|---|---|---|
| T005 | `copy/common.ts` `failed` | "ถ้ายังไม่ได้ให้ใช้" to "ถ้ายังไม่ได้ ให้ใช้" (read as "not allowed to") |
| T012 | `copy/join.ts` `unknownCode` | "ถ้ายังไม่ได้ให้แจ้ง" to "ถ้ายังไม่ได้ ให้แจ้ง" (same) |
| T038 | `copy/teams.ts` create modal | "กด \"ส่งคำชวน\" แล้วเพื่อนแต่ละคนจะได้ปุ่มตอบรับ" (a missing แล้ว) |
| T049 | `copy/tester.ts` `modalNote` | "น้องม.2" to "เด็ก ม.2" (house rule) |

Everything else below had one reviewer only, so it is not applied; Big or a
native reader decides. Gemini's recurring themes: "ห้อง" instead of "ช่อง" for
Discord channels, "ตอบรับ" instead of "ยอมรับ" for invites, "ลองใหม่อีกที"
instead of "ลองอีกครั้ง", and active voice instead of "ทีมงานได้รับแจ้งแล้ว".

## Codex (logic)

Not run yet: Codex hit its usage limit on 2026-11-30 (reset 2026-12-01 00:32).

## Gemini (natural Thai), not applied

| ID | Current Thai (exact) | Suggested Thai | Why (one short line in English) |
|---|---|---|---|
| T003 | กดเชื่อม Discord ในหน้าที่นั่งของคุณบนเว็บ (ลิงก์อยู่ในอีเมลยืนยันการสมัคร) แล้วค่อยลองอีกครั้ง | ไปกดเชื่อม Discord ในหน้าที่นั่งบนเว็บก่อน (ลิงก์อยู่ในอีเมลยืนยันการสมัคร) แล้วค่อยลองใหม่ | "ไปกด...ก่อน แล้วค่อยลองใหม่" flows more naturally than stiff "แล้วค่อยลองอีกครั้ง". |
| T004 | ระบบกำลังยุ่ง ลองอีกครั้งในอีกสักครู่ | ตอนนี้ระบบคิวแน่น ลองใหม่อีกทีสักครู่ | "ระบบกำลังยุ่ง" is literal English ("system is busy"); "ระบบคิวแน่น" sounds natural in Thai. |
| T005 | มีบางอย่างผิดพลาด ลองอีกครั้ง ถ้ายังไม่ได้ให้ใช้ /report หรือแจ้งทีมงาน | ระบบขัดข้อง ลองใหม่อีกที ถ้ายังไม่ได้ ใช้ /report หรือแจ้งทีมงานได้เลย | "มีบางอย่างผิดพลาด" is translationese ("Something went wrong"); warmer ending. |
| T011 | ช่อง code ดูเหมือนมีข้อมูลติดต่อ ไม่ต้องใส่ข้อมูลส่วนตัว ใส่แค่รหัส 8 ตัวจากทีมงาน | ดูเหมือนใส่ช่องทางติดต่อมาในช่อง code ไม่ต้องใส่ข้อมูลส่วนตัว ใส่แค่รหัส 8 ตัวจากทีมงาน | Natural Thai phrasing instead of inanimate subject "ช่อง code ดูเหมือนมี...". |
| T012 | ไม่พบรหัสนี้ ตรวจรหัส 8 ตัวอีกครั้ง ถ้ายังไม่ได้ให้แจ้งทีมงาน | ไม่พบรหัสนี้ ลองเช็กรหัส 8 ตัวดูอีกที ถ้ายังไม่ได้แจ้งทีมงานได้เลย | "ลองเช็ก...ดูอีกที" and "แจ้งทีมงานได้เลย" feel like friendly Discord chat rather than a form error. |
| T013 | รหัสนี้ถูกใช้ไปแล้ว ถ้าไม่ใช่คุณที่ใช้ แจ้งทีมงานได้เลย | รหัสนี้ถูกใช้ไปแล้ว ถ้าคุณไม่ได้เป็นคนใช้ แจ้งทีมงานได้เลย | "ถ้าคุณไม่ได้เป็นคนใช้" is much more natural than translationese "ถ้าไม่ใช่คุณที่ใช้". |
| T016 | การลงทะเบียนของรหัสนี้ยังไม่ได้รับการยืนยัน แจ้งทีมงานได้เลย | รหัสนี้ยังไม่ได้ยืนยันการสมัคร แจ้งทีมงานได้เลย | Drops bureaucratic passive voice ("การลงทะเบียน...ยังไม่ได้รับการยืนยัน") for direct Thai. |
| T017 | ไม่พบการลงทะเบียนของรหัสนี้ แจ้งทีมงานได้เลย | ไม่พบข้อมูลการสมัครของรหัสนี้ แจ้งทีมงานได้เลย | "ข้อมูลการสมัคร" reads more naturally and less stiffly than "การลงทะเบียน". |
| T019 | ยืนยันตัวตนเรียบร้อย ขั้นต่อไป: กดปุ่มเลือกธาตุของคุณในห้อง start-here | ยืนยันตัวตนเรียบร้อย ไปกดปุ่มเลือกธาตุในห้อง start-here ได้เลย | Drops stiff manual-style "ขั้นต่อไป:" for a friendly, conversational prompt. |
| T020 | คุณยืนยันตัวตนไว้แล้ว ถ้ายังไม่ได้เลือกธาตุ กดปุ่มเลือกธาตุในห้อง start-here | ยืนยันตัวตนไว้แล้ว ถ้ายังไม่ได้เลือกธาตุ ไปกดปุ่มในห้อง start-here ได้เลย | Avoids repeating "เลือกธาตุ" twice and reads more smoothly. |
| T022 | ยืนยันตัวตนเรียบร้อย แต่ตอนนี้บอทยังเปิดห้องอื่นให้ไม่ได้ ทีมงานได้รับแจ้งแล้วและจะแก้ให้เร็วที่สุด | ยืนยันตัวตนเรียบร้อย แต่ตอนนี้บอทยังเปิดห้องอื่นให้ไม่ได้ แจ้งทีมงานไปแล้ว เดี๋ยวทีมงานรีบจัดการให้ | Replaces formal passive "ทีมงานได้รับแจ้งแล้วและจะแก้ให้เร็วที่สุด" with reassuring human Thai. |
| T023 | ยังไม่มีทีม? เลือกธาตุของคุณ (เชื่อม Discord ในหน้าที่นั่งบนเว็บก่อน) เปลี่ยนได้จนกว่าจะอยู่ในทีม | ยังไม่มีทีม เลือกธาตุไว้ก่อนได้เลย (ต้องเชื่อม Discord ในหน้าที่นั่งบนเว็บก่อน) เปลี่ยนธาตุได้จนกว่าจะมีทีม | More natural flow without English-style "?", and "จนกว่าจะมีทีม" reads smoother. |
| T027 | บันทึกธาตุ ${label(element)} แล้ว แต่ตอนนี้บอทยังเปลี่ยน role ให้ไม่ได้ ทีมงานได้รับแจ้งแล้ว | บันทึกธาตุ ${label(element)} ให้แล้ว แต่ตอนนี้บอทยังเปลี่ยน role ไม่ได้ แจ้งทีมงานไปแล้ว | Replaces passive "ทีมงานได้รับแจ้งแล้ว" with natural active Thai. |
| T028 | กดเชื่อม Discord ในหน้าที่นั่งของคุณบนเว็บ (ลิงก์อยู่ในอีเมลยืนยันการสมัคร) แล้วค่อยเลือกธาตุ | ไปกดเชื่อม Discord ในหน้าที่นั่งบนเว็บก่อน (ลิงก์อยู่ในอีเมลยืนยันการสมัคร) แล้วค่อยมาเลือกธาตุ | Matches T003 with natural "ไปกด...ก่อน แล้วค่อยมา..." cadence. |
| T029 | คุณอยู่ในทีมแล้ว เปลี่ยนธาตุเองไม่ได้ ถ้าจำเป็นให้แจ้งทีมงาน | อยู่ในทีมแล้ว เปลี่ยนธาตุเองไม่ได้ ถ้าจำเป็นต้องเปลี่ยน แจ้งทีมงานได้เลย | Softer, friendlier phrasing than clipped "ถ้าจำเป็นให้แจ้งทีมงาน". |
| T033 | ตั้งทีม: ชื่อโปรเจกต์ ธาตุหลัก และเพื่อนร่วมทีม 1-4 คน | ตั้งทีม ใส่ชื่อโปรเจกต์ เลือกธาตุหลัก และชวนเพื่อน 1-4 คน | Action verbs read far more naturally in Thai than a colon-separated noun list. |
| T035 | ชื่อโปรเจกต์ของทีม ไม่ใส่ชื่อจริงหรือช่องทางติดต่อ | ชื่อโปรเจกต์ของทีม (ห้ามใส่ชื่อจริงหรือช่องทางติดต่อ) | "ห้ามใส่..." is clearer and more natural than "ไม่ใส่...", matching T037. |
| T036 | ปิดรับการตั้งทีมแล้ว ถ้ายังไม่มีทีม ใช้ /report แจ้งทีมงาน | ปิดรับการตั้งทีมแล้ว ถ้ายังไม่มีทีม ใช้ /report แจ้งทีมงานได้เลย | Adding "ได้เลย" makes the fallback supportive instead of abrupt. |
| T038 | เลือกให้ครบแล้วกด "ส่งคำชวน" เพื่อนแต่ละคนจะได้ปุ่มตอบรับใน #start-here | เลือกให้ครบแล้วกด "ส่งคำชวน" บอทจะส่งคำชวนให้เพื่อนกดรับใน #start-here | "ได้ปุ่มตอบรับ" is literal English ("get an accept button"); active bot wording reads naturally. |
| T038 | ทีมต้องมีเพื่อนร่วมทีม 1-4 คน (รวมคุณเป็น 2-5 คน) | ชวนเพื่อนร่วมทีมได้ 1-4 คน (รวมคุณเป็น 2-5 คน) | Avoids repeating "ทีม" twice in one clause. |
| T038 | เลือกได้เฉพาะเพื่อนร่วมทีม ไม่ใช่บอท | ชวนได้เฉพาะเพื่อน ชวนบอทเข้าทีมไม่ได้ | Punchier and more natural Discord tone than "ไม่ใช่บอท". |
| T039 | ส่งคำชวนสำหรับ **${project(o.name)}** ไปที่ #start-here แล้ว (${o.invitees.map((id) => `<@${id}>`).join(" ")}) ทีมจะเริ่มเมื่อมีเพื่อนกดยอมรับอย่างน้อย 1 คน แล้วบอทจะเปิดห้องทีมให้ | ส่งคำชวนเข้าทีม **${project(o.name)}** ไปที่ #start-here แล้ว (${o.invitees.map((id) => `<@${id}>`).join(" ")}) พอมีเพื่อนกดตอบรับอย่างน้อย 1 คน บอทจะเปิดห้องทีมให้เลย | "ส่งคำชวนสำหรับ" and "ทีมจะเริ่มเมื่อ..." sound translated; "พอมีเพื่อนกดตอบรับ..." flows like real Thai. |
| T039 | สร้างทีมแล้ว แต่ส่งคำชวนไม่สำเร็จ แจ้งทีมงานด้วย /report | สร้างทีมแล้ว แต่ส่งคำชวนไม่สำเร็จ ใช้ /report แจ้งทีมงานได้เลย | Smoother, friendlier fallback phrasing. |
| T040 | ยอมรับ | ตอบรับ | "ตอบรับ" is the natural Thai word for accepting an invite ("ยอมรับ" feels like terms of service). |
| T041 | <@${inviteeId}> ยอมรับคำชวนเข้าทีม **${project(name)}** แล้ว | <@${inviteeId}> ตอบรับคำชวนเข้าทีม **${project(name)}** แล้ว | "ตอบรับคำชวน" is the idiomatic Thai collocation (not "ยอมรับคำชวน"). |
| T041 | คำชวนนี้ปิดแล้ว | คำชวนนี้ปิดไปแล้ว | "ปิดไปแล้ว" sounds more natural in Thai than clipped "ปิดแล้ว". |
| T042 | ทีมเริ่มแล้ว! แปลงที่ ${plot(slot)} บอทกำลังเปิดห้องทีม อีกสักครู่จะเห็นห้องใหม่ | ทีมพร้อมแล้ว! ได้แปลงที่ ${plot(slot)} บอทกำลังเปิดห้องทีมให้ อีกสักครู่จะเห็นห้องใหม่ | "ทีมเริ่มแล้ว!" is literal English; "ทีมพร้อมแล้ว! ได้แปลงที่..." feels natural and upbeat. |
| T042 | เข้าทีมแล้ว (แปลงที่ ${plot(slot)}) ห้องทีมจะเปิดให้คุณในอีกสักครู่ | เข้าทีมแล้ว (แปลงที่ ${plot(slot)}) เดี๋ยวห้องทีมจะขึ้นมาให้ในอีกสักครู่ | "ห้องทีมจะเปิดให้คุณ" sounds translated; "เดี๋ยวห้องทีมจะขึ้นมาให้" is natural Discord Thai. |
| T042 | ยอมรับแล้ว รอเพื่อนอีกคนกดยอมรับ | ตอบรับแล้ว รอเพื่อนอีกคนกดตอบรับ | Matches "ตอบรับ" for invites instead of stiff "ยอมรับ". |
| T043 | 2. ทุกครั้งที่ลองให้คนจริงใช้ บันทึกด้วย /tester ในห้องนี้ | 2. ทุกครั้งที่ให้คนจริงลองใช้ มาบันทึกด้วย /tester ในห้องนี้ | "ให้คนจริงลองใช้" is natural Thai word order (not "ลองให้คนจริงใช้"). |
| T043 | 3. ทุกวันกด /checkin ในห้องนี้ | 3. พิมพ์ /checkin ในห้องนี้ทุกวัน | Slash commands are typed ("พิมพ์") and putting "ทุกวัน" at the end flows more naturally. |
| T043 | โน้ตใหม่บนบอร์ดจะเห็นหลังจากรีโหลดหน้าบอร์ด | ถ้ามีโน้ตใหม่บนบอร์ด รีโหลดหน้าบอร์ดก่อนถึงจะเห็น | Conditional "ถ้ามี... ก่อนถึงจะเห็น" reads far better than passive English structure. |
| T044 | ทีมงานตั้งทีมหรือเข้าร่วมทีมนักเรียนไม่ได้ ทีมมีแค่นักเรียน | ทีมงานตั้งทีมหรือเข้าทีมนักเรียนไม่ได้ ทีมมีไว้สำหรับนักเรียนเท่านั้น | Smoother phrasing than abrupt "ทีมมีแค่นักเรียน". |
| T045 | กดเชื่อม Discord ในหน้าที่นั่งของคุณบนเว็บ (ลิงก์อยู่ในอีเมลยืนยันการสมัคร) แล้วค่อยตั้งทีม | ไปกดเชื่อม Discord ในหน้าที่นั่งบนเว็บก่อน (ลิงก์อยู่ในอีเมลยืนยันการสมัคร) แล้วค่อยมาตั้งทีม | Matches T003/T028 with natural "ไปกด...ก่อน แล้วค่อยมา..." cadence. |
| T046 | คำชวนนี้หมดเวลาแล้ว (24 ชั่วโมง) ขอให้เพื่อนชวนใหม่ | คำชวนนี้หมดอายุแล้ว (เกิน 24 ชั่วโมง) ให้เพื่อนชวนมาใหม่ได้เลย | "หมดอายุ" fits invites better than "หมดเวลา", and "ให้เพื่อนชวนมาใหม่ได้เลย" is friendlier. |
| T046 | เกาะเต็มแล้ว แจ้งทีมงานด้วย /report | ตอนนี้เกาะเต็มแล้ว ใช้ /report แจ้งทีมงานได้เลย | Less abrupt and matches other /report prompts. |
| T046 | ตรวจบทบาทใน Discord ไม่สำเร็จ ลองอีกครั้งในอีกสักครู่ | เช็ก role ใน Discord ไม่สำเร็จ ลองใหม่อีกทีในอีกสักครู่ | Thai Discord users say "role", never literal "บทบาท" (consistent with T027/T030-T032). |
| T047 | บันทึกคนที่ลองใช้งานโปรเจกต์ของทีม (ใช้ในช่องของทีม) | บันทึกคนที่มาลองใช้โปรเจกต์ของทีม (ใช้ในห้องของทีม) | "คนที่มาลองใช้" and "ห้องของทีม" sound more natural in Thai Discord than "ช่องของทีม". |
| T049 | ห้ามใส่ชื่อจริง ช่องทางติดต่อ หรือรูปของใคร ใช้คำกว้าง ๆ เช่น "เพื่อนห้องข้าง ๆ" หรือ "น้องม.2" | ห้ามใส่ชื่อจริง ช่องทางติดต่อ หรือรูปใคร ใช้คำกว้าง ๆ แทน เช่น "เพื่อนห้องข้าง ๆ" หรือ "รุ่นน้อง ม.2" | Smoother flow ("รูปใคร", "ใช้คำกว้าง ๆ แทน") and "รุ่นน้อง ม.2" avoids bare "น้อง". |
| T050 | ใครลอง (คำกว้าง ๆ ไม่ใช่ชื่อ) | ใครเป็นคนลอง (คำกว้าง ๆ ไม่ใส่ชื่อ) | "ไม่ใส่ชื่อ" is natural Thai instruction vs literal "ไม่ใช่ชื่อ". |
| T050 | คำพูดสั้น ๆ ของเขา (ไม่ใส่ก็ได้) | เขาพูดว่าอะไรสั้น ๆ (ไม่ใส่ก็ได้) | Conversational question matches "เขาลองทำอะไร" right above it. |
| T053 | ช่อง "${field}" มีสิ่งที่ดูเหมือนช่องทางติดต่อ (อีเมล ลิงก์ เบอร์โทร หรือไอดีโซเชียล) กดปุ่มด้านล่างเพื่อแก้ ข้อความที่พิมพ์ไว้ยังอยู่ | ช่อง "${field}" ดูเหมือนมีช่องทางติดต่อ (อีเมล ลิงก์ เบอร์โทร หรือไอดีโซเชียล) กดปุ่มด้านล่างแก้ได้เลย ข้อความที่พิมพ์ไว้ยังอยู่ครบ | Drops translationese "มีสิ่งที่ดูเหมือน..." and makes the reassurance feel warmer. |
| T054 | แก้แล้วส่งอีกครั้ง | แก้แล้วส่งใหม่ | Shorter, punchier button label. |
| T055 | ใช้คำสั่งนี้ได้เฉพาะในช่องของทีมคุณ | ใช้คำสั่งนี้ได้เฉพาะในห้องของทีมคุณ | Thai Discord users call channels "ห้อง" (consistent with T069). |
| T055 | คุณไม่ได้อยู่ในทีมของช่องนี้ | คุณไม่ได้อยู่ในทีมของห้องนี้ | Uses "ห้อง" consistently for Discord channels. |
| T056 | บันทึกเดิมนี้ส่งไปแล้ว ไม่ได้บันทึกซ้ำ | ข้อมูลนี้ส่งไปแล้ว ไม่ได้บันทึกซ้ำ | "บันทึกเดิมนี้" feels stiff/translated; "ข้อมูลนี้ส่งไปแล้ว" is natural Thai. |
| T057 | แคนวาส: กำลังเขียนโน้ตลงแคนวาสของทีม… | แคนวาส: กำลังแปะโน้ตลงแคนวาสของทีม… | "แปะโน้ต" is the idiomatic Thai verb for whiteboard sticky notes. |
| T057 | แคนวาส: เขียนโน้ตแล้ว รีโหลดบอร์ดเพื่อดู | แคนวาส: แปะโน้ตให้แล้ว รีโหลดหน้าบอร์ดดูได้เลย | Friendlier, more natural phrasing than literal "รีโหลดบอร์ดเพื่อดู". |
| T057 | แคนวาส: เขียนโน้ตไม่สำเร็จ ทีมงานจะลองใหม่ บันทึกนี้ยังนับอยู่ | แคนวาส: แปะโน้ตไม่สำเร็จ เดี๋ยวทีมงานลองใหม่ให้ บันทึกนี้ยังนับตามปกติ | Warmer and more idiomatic reassurance. |
| T057 | แคนวาส: บันทึกนี้ถูกทีมงานลบแล้ว จึงไม่เขียนลงแคนวาส | แคนวาส: บันทึกนี้ถูกทีมงานลบไปแล้ว เลยไม่ได้แปะลงแคนวาส | Drops formal "จึงไม่..." for natural conversational "เลยไม่ได้...". |
| T059 | แก้ได้เฉพาะคนที่บันทึกเอง | แก้ได้เฉพาะคนที่ส่งบันทึกนี้ | "คนที่บันทึกเอง" sounds awkward; "คนที่ส่งบันทึกนี้" is clear and natural. |
| T059 | ไม่พบบันทึกล่าสุดของคุณ ใช้ปุ่ม "แก้" ใต้คำตอบของ /tester แทน | ไม่พบบันทึกล่าสุดของคุณ ลองกดปุ่ม "แก้" ใต้ข้อความของ /tester แทนได้เลย | "ใต้ข้อความของ /tester" reads naturally vs literal "ใต้คำตอบของ /tester". |
| T060 | ทีมของคุณเช็กอินวันนี้ไปแล้ว ไม่ต้องทำซ้ำ | ทีมเช็กอินวันนี้ไปแล้ว ไม่ต้องกดซ้ำ | Punchier and less formal than "ไม่ต้องทำซ้ำ". |
| T065 | คลิกขวาที่กรอบแคนวาสโปรเจกต์ของทีม เลือกคัดลอกลิงก์ของวัตถุ (Copy link to object) แล้ววางลิงก์นั้นใน /canvas link | คลิกขวาที่กรอบแคนวาสโปรเจกต์ของทีม เลือก "คัดลอกลิงก์ของวัตถุ" (Copy link to object) แล้วเอาลิงก์มาวางใน /canvas link | Quoting the menu label improves scannability and "เอาลิงก์มาวางใน" sounds more natural. |
| T070 | อ่านลิงก์นี้ไม่ออก วางลิงก์แคนวาสของทีม เช่น passionseed.org/whiteboard/...?focus=... | ลิงก์นี้ใช้ไม่ได้ ลองวางลิงก์แคนวาสของทีม เช่น passionseed.org/whiteboard/...?focus=... | "อ่านลิงก์นี้ไม่ออก" is literal English ("can't read this link"); "ลิงก์นี้ใช้ไม่ได้" is natural Thai. |
| T070 | ลิงก์นี้ยังไม่ชี้ไปที่แคนวาสของทีม ${HOW_TO_COPY} | ลิงก์นี้ยังไม่ได้เจาะจงไปที่กรอบแคนวาสของทีม ${HOW_TO_COPY} | "ไม่ชี้ไปที่" is literal English ("doesn't point to"); "ไม่ได้เจาะจงไปที่กรอบ..." is clearer. |
| T073 | แทนแคนวาสเดิมแล้ว บันทึก /tester ของทีมจะไปอยู่บนแคนวาสนี้ | เปลี่ยนมาเชื่อมแคนวาสนี้แทนอันเดิมแล้ว ต่อไปบันทึก /tester ของทีมจะมาขึ้นบนนี้ | "แทนแคนวาสเดิมแล้ว" sounds abrupt/translated; "เปลี่ยนมาเชื่อม...แทนอันเดิมแล้ว" is much clearer. |
| T074 | โน้ตใหม่จากบอทจะเห็นบนบอร์ดหลังจากรีโหลดหน้าบอร์ด | ถ้ามีโน้ตใหม่จากบอท รีโหลดหน้าบอร์ดก่อนถึงจะเห็น | Matches T043 with natural conditional Thai flow. |
| T075 | ปักหมุดลิงก์ในห้องนี้ไม่ได้ แต่แคนวาสเชื่อมแล้วตามปกติ | ปักหมุดลิงก์ในห้องนี้ไม่ได้ แต่เชื่อมแคนวาสเรียบร้อยแล้ว | More natural active phrasing than "แคนวาสเชื่อมแล้วตามปกติ". |
| T076 | โน้ตใหม่จากบอทจะเห็นบนบอร์ดหลังจากรีโหลดหน้าบอร์ด | ถ้ามีโน้ตใหม่จากบอท รีโหลดหน้าบอร์ดก่อนถึงจะเห็น | Matches T074 with natural conditional Thai flow. |
| T077 | ลิงก์นี้ไม่ได้ชี้ไปที่แคนวาสโปรเจกต์ เพิ่มแคนวาสด้วย + แคนวาสโปรเจกต์ บนบอร์ด แล้วส่งลิงก์ของแคนวาสนั้น | ลิงก์นี้ไม่ใช่กรอบแคนวาสโปรเจกต์ กดปุ่ม "+ แคนวาสโปรเจกต์" บนบอร์ดเพื่อสร้างก่อน แล้วค่อยส่งลิงก์นั้นมา | Clearer UI instruction and avoids literal "ชี้ไปที่". |
| T077 | ล็อกอิน PassionSeed ด้วย Discord ก่อน แล้วแท็กเพื่อนร่วมทีมในแคนวาสด้วย ทีม จากนั้นใช้ /canvas link อีกครั้ง | ล็อกอิน PassionSeed ด้วย Discord ก่อน แล้วแท็กเพื่อนร่วมทีมในแคนวาสด้วย "ทีม" จากนั้นลองใช้ /canvas link อีกที | Quoting "ทีม" makes the UI label stand out and "ลองใช้...อีกที" flows better. |
| T077 | ไม่พบทีมที่ยังเล่นอยู่ในแปลงนี้ | ไม่พบทีมที่ยังใช้งานอยู่ในแปลงนี้ | "ยังเล่นอยู่" feels slightly off-register here; "ยังใช้งานอยู่" reads cleaner. |
| T083 | บอทยังมองไม่เห็นห้องเสียงตอนนี้ ลองอีกครั้งในอีกสักครู่ | ตอนนี้บอทยังมองไม่เห็นห้องเสียง ลองใหม่อีกทีในอีกสักครู่ | Putting "ตอนนี้" up front is natural Thai word order instead of trailing "right now". |
| T090 | แจ้งเรื่องที่ไม่โอเคให้ทีมงานดูแลรู้ (เห็นเฉพาะทีมงานดูแล) | แจ้งเรื่องที่ไม่สบายใจหรือไม่โอเคให้ทีมงานดูแล (เห็นเฉพาะทีมงานดูแล) | Warmer, more approachable wording for teens, and trims awkward "...ให้ทีมงานดูแลรู้". |
| T092 | เฉพาะทีมงานดูแลเท่านั้นที่เห็นเรื่องนี้ ไม่ต้องใส่ชื่อใครก็ได้ | เรื่องนี้จะเห็นเฉพาะทีมงานดูแลเท่านั้น ไม่ต้องใส่ชื่อใครก็ได้ | Topic-first word order flows more naturally and reassuringly in Thai. |
| T095 | ที่ไหน (ไม่ใส่ก็ได้) | เกิดขึ้นที่ไหน (ไม่ใส่ก็ได้) | Clearer and less blunt than bare "ที่ไหน". |
| T096 | ชื่อช่อง หรือลิงก์ข้อความ | ชื่อห้อง หรือลิงก์ข้อความ | Thai Discord users call channels "ห้อง" rather than "ช่อง". |
| T097 | ได้รับเรื่องแล้ว ขอบคุณที่บอกเรา Angpao จะติดตามเรื่องนี้ในพื้นที่ของกลุ่ม หรือกับผู้ปกครองของคุณ | ได้รับเรื่องแล้ว ขอบคุณที่บอกเรา Angpao จะช่วยตามเรื่องนี้ในห้องของกลุ่ม หรือติดต่อผ่านผู้ปกครองของคุณ | "ในพื้นที่ของกลุ่ม" is literal English ("group space"); "ช่วยตามเรื่องนี้ในห้องของกลุ่ม หรือติดต่อผ่าน..." feels warmer. |
| T098 | บันทึกเรื่องแล้ว แต่ยังส่งถึงทีมงานดูแลไม่ได้ ส่งข้อความเดิมอีกครั้งในอีกสักครู่ หรือบอกทีมงานในช่องของกลุ่ม | บันทึกเรื่องไว้แล้ว แต่ยังส่งต่อไปหาทีมงานดูแลไม่ได้ ลองส่งข้อความเดิมอีกครั้งในอีกสักครู่ หรือทักบอกทีมงานในห้องของกลุ่มได้เลย | Warmer tone and uses "ห้องของกลุ่ม" consistently. |
| T099 | ช่วยเล่าสั้น ๆ ว่าเกิดอะไรขึ้น แล้วส่งอีกครั้ง | ช่วยเล่าสั้น ๆ ว่าเกิดอะไรขึ้น แล้วกดส่งใหม่อีกที | More conversational Discord phrasing than formal "ส่งอีกครั้ง". |
| T100 | ส่งหลายเรื่องในชั่วโมงนี้แล้ว ถ้าเร่งด่วนให้บอกทีมงานในช่องของกลุ่ม | ชั่วโมงนี้ส่งหลายเรื่องแล้ว ถ้ามีเรื่องด่วนทักบอกทีมงานในห้องของกลุ่มได้เลย | More natural Thai phrasing and consistent "ห้องของกลุ่ม". |
| T110 | มีคนลองใช้งานโปรเจกต์นี้เป็นคนแรกแล้ว ตะเกียงที่แปลงนี้ติดแล้ว | มีคนมาลองใช้โปรเจกต์นี้เป็นคนแรก ตะเกียงแปลงนี้จุดติดแล้ว! | Fixes double "แล้ว...แล้ว" and "จุดติดแล้ว!" avoids "ติด" reading like "stuck", making the milestone punchy. |
| T111 | เกาะ Elemental แปลง ${slotLabel(slot)} ตะเกียงติด | เกาะ Elemental แปลง ${slotLabel(slot)} จุดตะเกียงแล้ว | "จุดตะเกียงแล้ว" is clearer and more natural than "ตะเกียงติด". |
| T112 | Elemental เริ่มแล้ว | Elemental เริ่มแล้ว! | Adds natural kickoff energy instead of reading like a flat status log. |
| T112 | 2. ทีมที่สมัครด้วยกันบนเว็บ มีที่บนเกาะให้แล้ว | 2. ทีมที่สมัครมาด้วยกันบนเว็บ มีแปลงบนเกาะให้เรียบร้อยแล้ว | Uses "แปลงบนเกาะ" and warmer phrasing ("สมัครมาด้วยกัน...ให้เรียบร้อยแล้ว"). |
| T112 | 3. ยังไม่มีทีม? กดปุ่มเลือกธาตุ${startHere ? ` ในห้อง <#${startHere}>` : ""} แล้วรวมทีมด้วย /team create | 3. ยังไม่มีทีม? กดปุ่มเลือกธาตุ${startHere ? ` ในห้อง <#${startHere}>` : ""} แล้วตั้งทีมด้วย /team create | "ตั้งทีม" is more direct and matches /team create copy everywhere else. |
| T114 | กองไฟกำลังจะเริ่ม เข้ามาที่ <#${voice}> ได้เลย | รอบกองไฟกำลังจะเริ่ม เข้ามาที่ <#${voice}> ได้เลย | Thai teens say "รอบกองไฟ" for a campfire session; bare "กองไฟกำลังจะเริ่ม" sounds translated. |
| T114 | กองไฟกำลังจะเริ่ม | รอบกองไฟกำลังจะเริ่มแล้ว | "รอบกองไฟกำลังจะเริ่มแล้ว" sounds natural in Thai. |
| T118 | วันนี้ยังไม่มีธาตุไหนโต | วันนี้ยังไม่มีธาตุไหนโตเพิ่ม | Adding "เพิ่ม" sounds more natural and clarifies it means today's growth. |
| T119 | การ์ดประจำคืน Elemental | การ์ดสรุปประจำคืน Elemental | "การ์ดประจำคืน" is literal English ("nightly card"); "การ์ดสรุปประจำคืน" reads naturally. |
| T120 | วันนี้ทีมนี้ยังไม่ได้เช็กอิน พิมพ์ /checkin ก่อนเที่ยงคืน หรือบันทึกคนที่ได้คุยด้วยวันนี้ด้วย /tester ก็นับเหมือนกัน | วันนี้ทีมยังไม่ได้เช็กอิน พิมพ์ /checkin ก่อนเที่ยงคืนได้เลย หรือใช้ /tester บันทึกคนที่ได้คุยวันนี้ก็นับเหมือนกัน | Removes clunky double "ด้วย...ด้วย" and feels warmer than distant "ทีมนี้". |
| T123 | ทุกแปลงคือโปรเจกต์ของหนึ่งทีม ต้นไม้โตขึ้นเมื่อมีคนลองใช้งาน | ทุกแปลงคือโปรเจกต์ของแต่ละทีม ต้นไม้จะโตขึ้นทุกครั้งที่มีคนมาลองใช้ | Replaces literal "ของหนึ่งทีม" and stiff "เมื่อมีคนลองใช้งาน" with vivid, natural Thai. |
| T132 | ตอนนี้ยังแสดงเกาะไม่ได้ ลองใหม่อีกครั้งในอีกสักครู่ | ตอนนี้ยังโหลดข้อมูลเกาะไม่ได้ ลองใหม่อีกทีสักครู่ | "โหลดข้อมูลเกาะไม่ได้" sounds much more natural than literal "แสดงเกาะไม่ได้". |

## Cursor (proofreading)

| ID | Current Thai (exact) | Corrected Thai | Error (one short line in English) |
|---|---|---|---|
| T005 | มีบางอย่างผิดพลาด ลองอีกครั้ง ถ้ายังไม่ได้ให้ใช้ /report หรือแจ้งทีมงาน | มีบางอย่างผิดพลาด ลองอีกครั้ง ถ้ายังไม่ได้ ให้ใช้ /report หรือแจ้งทีมงาน | Missing space before imperative ให้; ไม่ได้ให้ reads as “not allowed to” |
| T012 | ไม่พบรหัสนี้ ตรวจรหัส 8 ตัวอีกครั้ง ถ้ายังไม่ได้ให้แจ้งทีมงาน | ไม่พบรหัสนี้ ตรวจรหัส 8 ตัวอีกครั้ง ถ้ายังไม่ได้ ให้แจ้งทีมงาน | Missing space before imperative ให้; ไม่ได้ให้ reads as “not allowed to” |
| T038 | เลือกให้ครบแล้วกด "ส่งคำชวน" เพื่อนแต่ละคนจะได้ปุ่มตอบรับใน #start-here | เลือกให้ครบแล้วกด "ส่งคำชวน" แล้วเพื่อนแต่ละคนจะได้ปุ่มตอบรับใน #start-here | Missing แล้ว; เพื่อน reads as the object of กด |
| T049 | ห้ามใส่ชื่อจริง ช่องทางติดต่อ หรือรูปของใคร ใช้คำกว้าง ๆ เช่น "เพื่อนห้องข้าง ๆ" หรือ "น้องม.2" | ห้ามใส่ชื่อจริง ช่องทางติดต่อ หรือรูปของใคร ใช้คำกว้าง ๆ เช่น "เพื่อนห้องข้าง ๆ" หรือ "เด็กม.2" | น้อง is banned for students; use เด็กม.2 in the example |

## Where each ID is

- T001: `bot/src/elemental/copy/common.ts:9`
- T002: `bot/src/elemental/copy/common.ts:11`
- T003: `bot/src/elemental/copy/common.ts:13`
- T004: `bot/src/elemental/copy/common.ts:15`
- T005: `bot/src/elemental/copy/common.ts:17`
- T006: `bot/src/elemental/copy/common.ts:19`
- T007: `bot/src/elemental/copy/join.ts:16`
- T008: `bot/src/elemental/copy/join.ts:18`
- T009: `bot/src/elemental/copy/join.ts:20`
- T010: `bot/src/elemental/copy/join.ts:23`
- T011: `bot/src/elemental/copy/join.ts:25`
- T012: `bot/src/elemental/copy/join.ts:28`
- T013: `bot/src/elemental/copy/join.ts:30`
- T014: `bot/src/elemental/copy/join.ts:32`
- T015: `bot/src/elemental/copy/join.ts:34`
- T016: `bot/src/elemental/copy/join.ts:36`
- T017: `bot/src/elemental/copy/join.ts:38`
- T018: `bot/src/elemental/copy/join.ts:40`
- T019: `bot/src/elemental/copy/join.ts:43`
- T020: `bot/src/elemental/copy/join.ts:45`
- T021: `bot/src/elemental/copy/join.ts:47`
- T022: `bot/src/elemental/copy/join.ts:49`
- T023: `bot/src/elemental/copy/join.ts:53`
- T024: `bot/src/elemental/copy/join.ts:57`
- T025: `bot/src/elemental/copy/join.ts:59`
- T026: `bot/src/elemental/copy/join.ts:62`
- T027: `bot/src/elemental/copy/join.ts:64`
- T028: `bot/src/elemental/copy/join.ts:67`
- T029: `bot/src/elemental/copy/join.ts:69`
- T030: `bot/src/elemental/copy/join.ts:72`
- T031: `bot/src/elemental/copy/join.ts:75`
- T032: `bot/src/elemental/copy/join.ts:77`
- T033: `bot/src/elemental/copy/teams.ts:29`
- T034: `bot/src/elemental/copy/teams.ts:33`
- T035: `bot/src/elemental/copy/teams.ts:37`
- T036: `bot/src/elemental/copy/teams.ts:40`
- T037: `bot/src/elemental/copy/teams.ts:44`
- T038: `bot/src/elemental/copy/teams.ts:49`
- T039: `bot/src/elemental/copy/teams.ts:66`
- T040: `bot/src/elemental/copy/teams.ts:73`
- T041: `bot/src/elemental/copy/teams.ts:78`
- T042: `bot/src/elemental/copy/teams.ts:84`
- T043: `bot/src/elemental/copy/teams.ts:90`
- T044: `bot/src/elemental/copy/teams.ts:101`
- T045: `bot/src/elemental/copy/teams.ts:119`
- T046: `bot/src/elemental/copy/teams.ts:122`
- T047: `bot/src/elemental/copy/tester.ts:28`
- T048: `bot/src/elemental/copy/tester.ts:33`
- T049: `bot/src/elemental/copy/tester.ts:36`
- T050: `bot/src/elemental/copy/tester.ts:38`
- T051: `bot/src/elemental/copy/tester.ts:45`
- T052: `bot/src/elemental/copy/tester.ts:52`
- T053: `bot/src/elemental/copy/tester.ts:60`
- T054: `bot/src/elemental/copy/tester.ts:65`
- T055: `bot/src/elemental/copy/tester.ts:68`
- T056: `bot/src/elemental/copy/tester.ts:72`
- T057: `bot/src/elemental/copy/tester.ts:76`
- T058: `bot/src/elemental/copy/tester.ts:82`
- T059: `bot/src/elemental/copy/tester.ts:85`
- T060: `bot/src/elemental/copy/tester.ts:93`
- T061: `bot/src/elemental/copy/tester.ts:98`
- T062: `bot/src/elemental/copy/tester.ts:104`
- T063: `bot/src/elemental/copy/tester.ts:106`
- T064: `bot/src/elemental/copy/tester.ts:115`
- T065: `bot/src/elemental/copy/canvas.ts:21`
- T066: `bot/src/elemental/copy/canvas.ts:25`
- T067: `bot/src/elemental/copy/canvas.ts:27`
- T068: `bot/src/elemental/copy/canvas.ts:29`
- T069: `bot/src/elemental/copy/canvas.ts:32`
- T070: `bot/src/elemental/copy/canvas.ts:35`
- T071: `bot/src/elemental/copy/canvas.ts:45`
- T072: `bot/src/elemental/copy/canvas.ts:47`
- T073: `bot/src/elemental/copy/canvas.ts:49`
- T074: `bot/src/elemental/copy/canvas.ts:51`
- T075: `bot/src/elemental/copy/canvas.ts:53`
- T076: `bot/src/elemental/copy/canvas.ts:59`
- T077: `bot/src/elemental/copy/canvas.ts:74`
- T078: `bot/src/elemental/copy/powerup.ts:11`
- T079: `bot/src/elemental/copy/powerup.ts:13`
- T080: `bot/src/elemental/copy/powerup.ts:15`
- T081: `bot/src/elemental/copy/powerup.ts:18`
- T082: `bot/src/elemental/copy/powerup.ts:20`
- T083: `bot/src/elemental/copy/powerup.ts:22`
- T084: `bot/src/elemental/copy/powerup.ts:24`
- T085: `bot/src/elemental/copy/powerup.ts:27`
- T086: `bot/src/elemental/copy/powerup.ts:30`
- T087: `bot/src/elemental/copy/powerup.ts:32`
- T088: `bot/src/elemental/copy/powerup.ts:34`
- T089: `bot/src/elemental/copy/powerup.ts:36`
- T090: `bot/src/elemental/copy/report.ts:13`
- T091: `bot/src/elemental/copy/report.ts:16`
- T092: `bot/src/elemental/copy/report.ts:18`
- T093: `bot/src/elemental/copy/report.ts:20`
- T094: `bot/src/elemental/copy/report.ts:22`
- T095: `bot/src/elemental/copy/report.ts:24`
- T096: `bot/src/elemental/copy/report.ts:26`
- T097: `bot/src/elemental/copy/report.ts:29`
- T098: `bot/src/elemental/copy/report.ts:31`
- T099: `bot/src/elemental/copy/report.ts:33`
- T100: `bot/src/elemental/copy/report.ts:35`
- T101: `bot/src/elemental/copy/report.ts:39`
- T102: `bot/src/elemental/copy/report.ts:41`
- T103: `bot/src/elemental/copy/report.ts:43`
- T104: `bot/src/elemental/copy/report.ts:45`
- T105: `bot/src/elemental/copy/report.ts:47`
- T106: `bot/src/elemental/copy/report.ts:49`
- T107: `bot/src/elemental/copy/report.ts:51`
- T108: `bot/src/elemental/copy/report.ts:53`
- T109: `bot/src/elemental/copy/report.ts:55`
- T110: `bot/src/elemental/copy/bell.ts:25`
- T111: `bot/src/elemental/copy/bell.ts:31`
- T112: `bot/src/elemental/copy/schedule.ts:38`
- T113: `bot/src/elemental/copy/schedule.ts:47`
- T114: `bot/src/elemental/copy/schedule.ts:51`
- T115: `bot/src/elemental/copy/schedule.ts:54`
- T116: `bot/src/elemental/copy/schedule.ts:56`
- T117: `bot/src/elemental/copy/schedule.ts:58`
- T118: `bot/src/elemental/copy/schedule.ts:64`
- T119: `bot/src/elemental/copy/schedule.ts:75`
- T120: `bot/src/elemental/copy/schedule.ts:80`
- T121: `bot/src/elemental/copy/schedule.ts:82`
- T122: `components/hackathon/elemental/island/copy.ts:8`
- T123: `components/hackathon/elemental/island/copy.ts:10`
- T124: `components/hackathon/elemental/island/copy.ts:12`
- T125: `components/hackathon/elemental/island/copy.ts:14`
- T126: `components/hackathon/elemental/island/copy.ts:16`
- T127: `components/hackathon/elemental/island/copy.ts:18`
- T128: `components/hackathon/elemental/island/copy.ts:20`
- T129: `components/hackathon/elemental/island/copy.ts:22`
- T130: `components/hackathon/elemental/island/copy.ts:24`
- T131: `components/hackathon/elemental/island/copy.ts:28`
- T132: `components/hackathon/elemental/island/copy.ts:30`
- T133: `components/hackathon/elemental/island/copy.ts:32`
