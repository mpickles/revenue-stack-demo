"""Builds the five Roadwren nurture email templates for HubSpot (coded HTML + HubL).

Run: python crm/hubspot/email_templates/build.py
The look follows docs/brand.md. Edit this file, never the generated .html files.
"""
import re, pathlib, html as H
SITE="https://roadwren-demo.vercel.app"; IMG=SITE+"/email/"
FONT="'Hanken Grotesk',Helvetica,Arial,sans-serif"; MONO="'IBM Plex Mono',Menlo,Consolas,monospace"
INK,MUTED,PAPER,LINE,BRAND,TINT="#191816","#55524b","#f4f1ea","#d9d4c8","#0e4f52","#e4ecea"
def utm(n,c): return f"?utm_source=hubspot&utm_medium=email&utm_campaign=nurture_below_threshold&utm_content=e{n}_{c}"
def p(t,mb=16): return f'<p class="tx" style="margin:0 0 {mb}px 0;font-family:{FONT};font-size:16px;line-height:24px;color:{INK};">{t}</p>'
def a(t,href): return f'<a class="lk" href="{href}" style="color:{BRAND};text-decoration:underline;font-weight:600;">{t}</a>'
SIZES={"route-map.png":(1200,640),"dispatch-map.png":(1200,640),"friday-report.png":(1200,560),"twenty-van-wall.png":(1200,640)}
def img(name,w,h,alt):
    name=name.replace(".png","-v2.png"); iw,ih=SIZES[name.replace("-v2","")]; h=round(536*ih/iw)
    return f'<img src="{IMG}{name}" width="536" height="{h}" alt="{alt}" style="display:block;width:100%;max-width:536px;height:auto;border:0;margin:8px 0 24px 0;">'
def row(n,title,text,square=False):
    mark=(f'<div style="width:14px;height:14px;border:2px solid {BRAND};border-radius:4px;font-size:0;line-height:0;margin-top:3px;">&nbsp;</div>' if square else f'<span class="lk" style="font-family:{MONO};font-size:13px;line-height:24px;font-weight:500;color:{BRAND};">{n:02d}</span>')
    return f'''<tr><td class="ln" width="36" valign="top" style="border-top:1px solid {LINE};padding:12px 0 12px 0;">{mark}</td>
<td class="tx ln" valign="top" style="border-top:1px solid {LINE};padding:12px 0 12px 0;font-family:{FONT};font-size:16px;line-height:24px;color:{INK};"><strong style="font-weight:600;">{title}</strong><br><span class="mu" style="font-size:15px;line-height:22px;color:{MUTED};">{text}</span></td></tr>'''
def box(inner): return f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px 0;">{inner}</table>'
def note(t): return f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px 0;"><tr><td class="bx tx" bgcolor="{TINT}" style="background-color:{TINT};padding:16px 24px;font-family:{FONT};font-size:17px;line-height:26px;color:{INK};">{t}</td></tr></table>'
def button(label,href):
    return f'''<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px 0;"><tr><td>
<!--[if mso]><v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="{href}" style="height:48px;v-text-anchor:middle;width:250px;" arcsize="9%" stroke="f" fillcolor="{BRAND}"><w:anchorlock/><center style="color:#ffffff;font-family:Arial,sans-serif;font-size:15px;font-weight:bold;">{label}</center></v:roundrect><![endif]-->
<!--[if !mso]><!--><a class="bt" href="{href}" style="display:inline-block;background-color:{BRAND};border-radius:4px;padding:14px 22px;font-family:{FONT};font-size:15px;line-height:20px;font-weight:600;color:#ffffff;text-decoration:none;">{label}</a><!--<![endif]-->
</td></tr></table>'''
SIGN=f'''<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px 0;"><tr>
<td class="bt" width="40" height="40" align="center" valign="middle" bgcolor="{BRAND}" style="background-color:{BRAND};border-radius:20px;font-family:{FONT};font-size:14px;line-height:40px;font-weight:600;color:#ffffff;">DR</td>
<td class="tx" valign="middle" style="padding-left:12px;font-family:{FONT};font-size:15px;line-height:20px;color:{INK};"><strong style="font-weight:600;">Dana Ruiz</strong><br><span class="mu" style="font-size:14px;color:{MUTED};">Fleet specialist, Roadwren</span></td></tr></table>'''
FOOT=f'''<table role="presentation" class="wrap" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;">
<tr><td class="mu pad" style="padding:24px 32px 8px 32px;font-family:{FONT};font-size:12px;line-height:18px;color:{MUTED};">
{{{{ site_settings.company_name }}}}, {{{{ site_settings.company_street_address_1 }}}}, {{{{ site_settings.company_city }}}}, {{{{ site_settings.company_state }}}} {{{{ site_settings.company_zip }}}}, {{{{ site_settings.company_country }}}}<br>
<a class="mu" href="{{{{ unsubscribe_link }}}}" style="color:{MUTED};text-decoration:underline;">Manage preferences</a> &nbsp;&middot;&nbsp; <a class="mu" href="{{{{ unsubscribe_link_all }}}}" style="color:{MUTED};text-decoration:underline;">Unsubscribe</a>
</td></tr></table>'''
HEAD='''<!--
  templateType: email
  isAvailableForNewContent: true
  label: %(label)s
-->
<!DOCTYPE html>
<html lang="en" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>{{ content.subject }}</title>
<!--[if mso]><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml><![endif]-->
<!--[if !mso]><!--><link href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;600&family=IBM+Plex+Mono:wght@500&display=swap" rel="stylesheet"><!--<![endif]-->
<style>
  :root { color-scheme: light dark; supported-color-schemes: light dark; }
  @media only screen and (max-width:620px) {
    .wrap { width:100%% !important; }
    .pad { padding-left:24px !important; padding-right:24px !important; }
    .h1 { font-size:23px !important; line-height:29px !important; }
  }
  @media (prefers-color-scheme: dark) {
    .bg, .hd { background-color:#121413 !important; }
    .card { background-color:#1c1f1e !important; }
    .tx, .h1 { color:#f1eee7 !important; }
    .mu { color:#aaa69c !important; }
    .bx { background-color:#1d3233 !important; }
    .ln { border-top-color:#3a3e3c !important; }
    .lk { color:#7fd0cc !important; }
    .bt { background-color:#7fd0cc !important; color:#0b2a2b !important; }
  }
</style>
</head>
<body class="bg" style="margin:0;padding:0;background-color:#f4f1ea;">
<div id="preview_text" style="display:none;font-size:1px;color:#f4f1ea;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;">{%% text "preview_text" label="Preview Text <span class=help-text>This will be used as the preview text that displays in some email clients</span>", value="", no_wrapper=True %%}&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;</div>
<table role="presentation" class="bg" width="100%%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f4f1ea" style="background-color:#f4f1ea;">
<tr><td align="center" style="padding:24px 12px;">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
'''
TAIL='''
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body>
</html>
'''
# Every personal detail has a fallback, so a contact with an empty field never sees a blank.
def token(prop,fallback): return "{{ personalization_token('"+prop+"', '"+fallback+"') }}"
HI=p("Hi "+token("contact.firstname","there")+",")
def designed(n,total,label,h1,body):
    return (HEAD % {"label":label}) + f'''<table role="presentation" class="wrap" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;">
<tr><td class="pad hd" bgcolor="{PAPER}" style="background-color:{PAPER};padding:8px 32px 20px 32px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
    <td class="tx" valign="middle" style="font-family:{FONT};font-size:20px;line-height:24px;font-weight:600;color:{INK};letter-spacing:-0.5px;">roadwren</td>
    <td class="mu" align="right" valign="middle" style="font-family:{MONO};font-size:12px;line-height:18px;font-weight:500;color:{MUTED};">Fleet notes {n} of {total}</td>
  </tr></table>
</td></tr>
<tr><td class="pad card" bgcolor="#ffffff" style="background-color:#ffffff;padding:32px 32px 8px 32px;">
<h1 class="h1" style="margin:0 0 16px 0;font-family:{FONT};font-size:26px;line-height:32px;font-weight:400;color:{INK};letter-spacing:-0.5px;">{h1}</h1>
{HI}
{body}
{SIGN}
</td></tr>
</table>
{FOOT}'''+TAIL
def plain(label,body):
    return (HEAD % {"label":label}) + f'''<table role="presentation" class="wrap" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;">
<tr><td class="pad card" bgcolor="#ffffff" style="background-color:#ffffff;padding:32px 32px 8px 32px;">
{HI}
{body}
{SIGN}
</td></tr>
</table>
{FOOT}'''+TAIL
e1=(p("You asked about Roadwren with a fleet under 20 vans. Our sales team starts at 20, so nobody will call you. Here is something useful instead: one van's day, and the three places it loses money.")
 + img("route-map.png",520,277,"Map of one van's day with three money leaks marked: idling at a job, driving back to a street it already visited, and arriving late.")
 + box(row(1,"Idling at the job","The engine runs while the tech works. Fuel burned, nothing moved.")
     + row(2,"Backtracking","Two jobs on the same street, done hours apart.")
     + row(3,"A missed window","The van is late. The customer books someone else."))
 + note("Ten vans idling 30 minutes a day is 25 hours of fuel a week.")
 + p("You can fix the first two with a shared calendar. " + a("Here is what changes when the fleet grows", SITE+"/"+utm(1,"text")) + "."))
e1+=button("See how fleets fix this", SITE+"/"+utm(1,"button"))
e2=(p("Northfield Plumbing ran 14 vans off a whiteboard and a group text. It worked for years.")
 + p("Then they hired their 20th tech. Two vans showed up at the same job. One sat in a lot all morning.")
 + p("They moved the board into Roadwren in an afternoon. Dispatch now sees every van on " + a("one map", SITE+"/"+utm(2,"text")) + ".")
 + img("dispatch-map.png",536,286,"The Roadwren dispatch map: nine vans as numbered dots on a street grid, and a list showing which van is on a job, driving, running late or free.")
 + note('"We did not need software at 14 vans. At 20 we could not run without it."<br><span class="mu" style="font-size:14px;line-height:22px;color:#55524b;">Sam Ortiz, owner, Northfield Plumbing, 22 vans</span>')
 + button("See the dispatch map", SITE+"/"+utm(2,"button"))
 + f'<p class="mu" style="margin:0 0 20px 0;font-family:{FONT};font-size:13px;line-height:20px;color:#55524b;">This story is an illustration. Northfield Plumbing is made up, and Roadwren is a demo company.</p>')
e3=(p("Five things, one person, every Friday before the vans go home. Print it or copy it. No software needed.")
 + box(row(1,"Odometers","Write down each van's reading. Compare it to last Friday.",True)
     + row(2,"Oil and service","Is any van within 500 miles of its next service? Book it now.",True)
     + row(3,"Tires and lights","One walk around each van. Two minutes.",True)
     + row(4,"Fuel","Does any van's fuel look high for its miles?",True)
     + row(5,"Next week","Who has which van, and which jobs are booked?",True))
 + p("A fleet under 20 can run on this list for years. Past 20 it starts to slip. " + a("Roadwren fills these in for you", SITE+"/"+utm(3,"text")) + ":",12)
 + img("friday-report.png",520,243,"A Roadwren Friday report showing the same five checks filled in: miles, service due, tires and lights, fuel, and next week's jobs.")
 + button("See the Friday report", SITE+"/"+utm(3,"button")))
e4=(p("Most fleets do not outgrow the whiteboard slowly. They hit a wall at about 20 vans. These are the three signs it is close.")
 + img("twenty-van-wall.png",536,286,"Bar chart of dispatch workload by fleet size from 1 to 24 vans: it rises slowly, then steeply near 20, where a wall marks the limit. Three marks before the wall show where the three signs appear.")
 + box(row(1,"Dispatch needs two people","One person can no longer hold the whole day in their head.")
     + row(2,"Drivers call in to ask what is next","The plan lives in one place, and they are not in it.")
     + row(3,"A customer tells you a van is late","You hear about it from them, not from your own team."))
 + note("If two of the three are true, you are near the wall.")
 + p("Nothing to do today. When you get there, " + a("this is what the first week on Roadwren looks like", SITE+"/"+utm(4,"text")) + ".")
 + button("See what changes at 20", SITE+"/"+utm(4,"button")))
def pick(t,band): return a(t, SITE+"/demo"+utm(5,"pick_"+band.replace(",","").replace("+","plus"))+"&fleet="+band)
e5=(p("When you first asked about Roadwren, you ran fewer than 20 vans.")
 + p("Most shops start to feel the strain at about 20. How many does "+token("contact.company","your shop")+" run now?")
 + p(pick("20 to 49","20-49")+" &nbsp;&middot;&nbsp; "+pick("50 to 199","50-199")+" &nbsp;&middot;&nbsp; "+pick("200 or more","200-499"))
 + p("Pick one and confirm on the next page. A person will get back to you within a day.")
 + p("Still under 20? Nothing to do. Or just reply to this email with a number.",22))
EMAILS=[
 (1,"Roadwren nurture 1 - problem","3 leaks in a small fleet","Idling, backtracking and missed windows. What each one costs a 10-van shop.","Three places a small fleet loses money",e1,0),
 (2,"Roadwren nurture 2 - proof","The whiteboard broke at 20 vans","How a 14-van plumbing shop got ready before it hit the wall.","The whiteboard broke at 20 vans",e2,7),
 (3,"Roadwren nurture 3 - value","Your 5-minute Friday fleet check","Five things to check every Friday. No software needed.","The five-minute Friday fleet check",e3,21),
 (4,"Roadwren nurture 4 - the wall","The 20-van wall","Three signs you are about to outgrow the whiteboard.","Three signs you are near the 20-van wall",e4,45),
 (5,"Roadwren nurture 5 - the ask","How many vans now?","One click. Takes five seconds.",None,e5,90)]
HERE=pathlib.Path(__file__).resolve().parent
def render(n):
    for k,label,subj,prev,h1,body,day in EMAILS:
        if k==n: return designed(k,4,label,h1,body) if h1 else plain(label,body)
def body_words(n):
    for k,label,subj,prev,h1,body,day in EMAILS:
        if k==n: return len(re.sub(r"<[^>]+>"," ",H.unescape(re.sub(r"\{\{.*?\}\}","word",HI+body))).split())
def main():
    for k,label,subj,prev,h1,body,day in EMAILS:
        (HERE/f"roadwren-nurture-{k}.html").write_text(render(k))
        print(f"email {k}: day {day}, subject {subj!r}, preview {prev!r}, {body_words(k)} words")
if __name__=="__main__": main()
