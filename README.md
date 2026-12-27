# SUNSET RACER

**English** · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md)

A real-time 3D racing game that runs in the browser: iPhone, iPad, Android and computers, held upright or sideways. Nothing to install.

**Play now: https://jerryliao713080.github.io/sunset-racer/**

![Screenshots](preview.jpg)

## Tracks

| Track | Length | Laps | What to expect |
| --- | --- | --- | --- |
| Island Sunset | 3.2 km | 3 | Cliffs, a cable-stayed bridge, a seaside town |
| Italy · Monza | 5.8 km | 2 | Long straights, chicanes, the arch of the old banking |
| Malaysia · Sepang | 5.5 km | 2 | Wide bends, two long straights, umbrella-roofed stands |
| Desert Canyon | 5.6 km | 2 | Five jumps, narrow red-rock gorges, a natural arch; the longest jump clears a canyon |
| Italy · Mugello | 5.2 km | 2 | Rolling Tuscan hills, fast linked bends, cypress trees |
| Spain · Barcelona | 4.7 km | 2 | Long right-handers, a stadium section, a saw-toothed mountain |
| Belgium · Spa | 7.0 km | 2 | 100 m of height difference, a steep uphill bend, fir forest |
| Mt. Akina | 4.7 km (10.1 km down and back) | One way | Follows the real course and height of a road on Mt. Haruna in Gunma, Japan: 258 m of descent and five hairpins in a row |
| Wuling | 7.2 km (14.8 km down and back) | One way | Taiwan's Provincial Highway 14A in full, from the Wuling car park (3,275 m) past Kunyang to the Yuanfeng car park (2,756 m), with nothing cut out. Snow at the top, melt water in the middle, dry road below, and the grip changes with it |
| Cross-Island Highway | 13.2 km (26.4 km down and back) | One way | A selection, not the whole road: eleven real stretches from Xiaofengkou to the Taroko Gate, joined by tunnels. Cedar forest, a sea of clouds, Tianxiang, Cimu Bridge, half tunnels in the cliffs, Changchun Shrine. Rockfall and an earthquake in the gorge |
| Taroko Gorge | 10.7 km (21.4 km down and back) | One way | The real road in full, from Tianxiang to the Shanyue suspension bridge. The Tunnel of Nine Turns and Swallow Grotto use the old road along the cliffs (today a footpath), shown as it was before the 2024 earthquake. Rockfall |
| Qingshui Cliff | 7.0 km | 2 | A real loop: the old Suhua road above the Pacific and through its old tunnels, then back at speed through the Renshui Tunnel of the new road. Rockfall and gravel trucks |
| Banqiao | 4.9 km | 2 | Streets of New Taipei City: twin towers, city hall, Wenhua Road, Fuzhong, the elevated metro with its trains |
| Taipei Xinyi | 3.9 km | 3 | Taipei 101, city hall, the memorial hall, the dome |
| Tokyo Night Run | 5.0 km | 2 | Tokyo Tower, Zojo-ji, the towers of Toranomon |
| Paris | 6.2 km | 2 | Champs-Élysées, Arc de Triomphe, Eiffel Tower, the Seine |
| San Francisco | 6.9 km | 2 | Steep streets that launch the car, cable-car tracks, the wharf |

The mountain roads can be run downhill, uphill, or down and back with oncoming rivals. Banqiao, Qingshui Cliff and the mountain roads have day and night. Every track also has rain and snow.

## Ways to play

- **Story**: start with a borrowed AE86. Nine chapters that visit every track, ten blacklist bosses, three endings. Change cars, earn parts, and race a twelve-round world final. Races you have finished can be driven again.
- **Single race** in seven modes, on every track:
  - Race: eight cars, first over the line wins.
  - Duel: one against one with a blacklist driver.
  - Police chase: up to five wanted levels, roadblocks and bounties. Stop next to a patrol car and you are caught. If you roll over, tap left and right to get back on your wheels before they reach you.
  - Knockout: the last car drops out at every mark.
  - Drift run: score by sliding, with a rising multiplier. Hit a wall and it is gone.
  - Toll run: reach the next toll gate before time runs out.
  - Time trial: race your own ghost, and send friends a link so they can chase it.
- **Season**: five cups. The World Season visits all 17 tracks, with a world map of stops and results. Weather and time of day are drawn anew every season, and rivals are paced to the car you bring.
- **Blacklist**: ten invented rivals to beat in order, with new paint as the prize.
- **Online**: see below.

There are four levels of difficulty. Street traffic, police, crash damage, leaving the track, rockfall, slow motion and smoke each have their own switch.

## Online

- **Quick join** puts you in a room with a free place, or opens one for you.
- **Create a room** and it appears in the worldwide list. The host picks track, weather, time of day and up to 8 players. A room can also be open only to people with the link.
- **Race rules** are set by the host before the start, are the same for everyone, and are locked during the race: performance, computer drivers and their level, contact, brake assist, steering, crash damage, leaving the track.
- **Performance** has three settings:
  - *Fair setups* (default): the car model does not matter. Everyone picks one of six setups: Balanced, Launch, Top speed, Grip, Agile or Nitro. Each is good at something and gives something else up. Engine power is trimmed for every track and weather, so that the same driver needs about the same time with any of them.
  - *Identical*: every car drives the same.
  - *Real cars*: each car as its data sheet says, so fast cars have the edge.
- Upgrades from the story never count online.

Players connect directly over WebRTC, and the host's device keeps the time, the computer drivers and the results. There is no game server. Rooms are found, and first contact is made, through public Nostr relays; connection addresses are encrypted for the receiver. Good to know:

- The host can see the IP address of everyone who joins, and they can see the host's.
- Some company and mobile networks block direct connections. Try another room or another network.
- When the host leaves, the room closes. After a dropped connection you have 25 seconds to be reconnected.
- Online races have no street traffic, police, rockfall or slow motion, and cannot be paused.

## Cars

Twelve cars, each with its own looks and engine sound: Nissan Skyline GT-R R34, Nissan GT-R R35, Toyota Supra A80, Mazda RX-7 FD3S, Mitsubishi Lancer Evolution IX, Subaru Impreza WRX STI, Honda Civic Type R EK9, Toyota AE86 Trueno, BMW M3 E30, Porsche 911 Turbo (930), Lamborghini Gallardo LP560 and Lamborghini Veneno.

Acceleration, top speed, grip and turning circle are worked out from factory figures, then adjusted to be fun, so they are not real-world data. Makers' badges and original plates have been removed. Car names and trademarks belong to their owners and are used here only to say which car it is. This is a free fan-made game, not connected with, approved by or sponsored by any car maker, circuit, racing series or landmark owner.

## Controls

| Action | Phone | Computer |
| --- | --- | --- |
| Steer | Arrows, bottom left | ← → or A D |
| Throttle (hold) | Green pedal, bottom right | ↑ or W |
| Brake; to drift, hold a direction and tap the brake | Brake pedal | ↓ or S |
| Nitro (one press burns the whole bottle) | Red bottle | Space |
| Short boost (needs one full bar) | Lightning | Shift or E |
| Camera: chase, bonnet, cockpit | Camera button, top left | C |
| Pause | Top right | Esc or P |

Hold the throttle to go and let go to slow down. If you would rather not, turn off Throttle button in Game settings: the car then speeds up by itself, and ↑ and W become nitro. The car never steers for you: hold to turn, let go to drive straight. In a slide, keep holding to tighten the line, let go to straighten up, and steer the other way to open the line. For a rally-style hairpin turn, brake in a straight line to about 70 km/h, then hold a direction and the brake together: the tail swings round to about 65 degrees. Let go of the brake just before the nose points at the exit. A quick flick the other way first lets you start it at a higher speed. The brake assist only slows you down, and it can be set to strong or off.

Graphics adapt to the speed of the device, and there is a Minimum setting for old phones (Game settings, Graphics). A browser with WebGL 2 is needed: iOS 15 or later, or a recent Chrome. For full screen on an iPhone, choose Share, then Add to Home Screen.

## Languages

Traditional Chinese, Simplified Chinese, English, Japanese and Korean. The game follows the language of the device and can be changed at the top of the game settings. Signs inside the 3D scenes stay as they are. Players in one room can each use their own language.

## Saved data

Your profile, records and progress stay in your own browser, and nothing is sent to a server. To move to another browser or phone, choose "Take progress along" in the driver profile and open the link there. A challenge link contains your name, number, colours, message and the line you drove in that race. Clearing browser data deletes everything.

## Running it yourself

No build step, but it has to be served over HTTP:

```
python3 -m http.server 8000
```

Then open http://localhost:8000. [FILES.md](FILES.md) says what each file does.

## Licence

**You may play it and share the link. You may not change it, publish copies elsewhere, sell it or use it commercially.** The game is under the [PolyForm Strict License 1.0.0](LICENSE.md). Please ask first if you want to do any of that.

Car models, music, map data and other third-party material keep their own licences. [NOTICE.md](NOTICE.md) says which files that covers, and [CREDITS.md](CREDITS.md) names the authors and sources.
