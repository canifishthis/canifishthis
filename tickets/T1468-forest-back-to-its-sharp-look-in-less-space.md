# T1468 — Forest back to its sharp look, in less space

Status: OPEN — later (after 0.12.0); the owner's ask to look at this again

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1468 | Forest back to its sharp look, in less space | OPEN | — | all (Claude): find a smaller way to draw today's sharp forest edges |

Source: owner, 2026-12-08, after picking T1443 option A (forest as one 9 MB picture layer, dimmed in dark): "we should
add a ticket to look at this again in future to make original forest look come back just smaller :)".

## Why
T1443 trades the vector wood's sharp edges (~37 m, 59 MB of the z12 basemap) for a z0-10 picture that is enlarged past
z10 (edges ~100 m, small woodlots blur at z14; 9 MB). The owner accepted the blur for the size, and wants the sharp look
back if it can be had small.

## Work
Measure ways to keep the original look in a few MB more than the picture layer, each with its MB and pictures at the
T1324 spots (lake district, lower Fraser) at z11 and z14 against today's vector wood and T1443's picture:
- vector wood only at the zooms the picture blurs (z11+), simplified harder, or merged per tile;
- a sharper picture past z10 only where forest edges are (higher zoom raster in a few areas, or a higher-zoom mask);
- a forest mask cut from our own data instead of OSM landuse; any other way found.

## Acceptance
A note with each way's MB and pictures; the owner picks; the pick becomes its own work. Size: M. Depends: T1443.
Owner: picks the look.
