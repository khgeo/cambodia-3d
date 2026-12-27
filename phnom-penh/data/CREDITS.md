# Photo credits

`facades.webp` and `facades.json`: fronts of 100 buildings around Phsar Thmei, Monivong, Charles de Gaulle, Ang Duong and Norodom.

- Source: 360 degree street photos from Mapillary by **kaart_2**, taken 6 January 2023, on Wikimedia Commons: [Photographs of Phnom Penh from Mapillary](https://commons.wikimedia.org/wiki/Category:Photographs_of_Phnom_Penh_from_Mapillary_(arpuNnhj4BHGUTR1MPdEWo))
- Licence: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). These two files are shared under the same licence.
- Changes: each front was flattened from the panorama onto its OpenStreetMap footprint, cropped, brightened, and the sky above the roofline was filled in. Building heights were measured from the rooflines.

Shop names and logos are part of the street as photographed and belong to their owners.

## Extra building footprints (`open.bin`)

- Source: Overture Maps Foundation, buildings theme, release 2026-12-16.0 (https://overturemaps.org)
- Google Open Buildings, CC BY 4.0 (https://sites.research.google/open-buildings/)
- Microsoft Global ML Building Footprints, ODbL (https://github.com/microsoft/GlobalMLBuildingFootprints)
- Changes: footprints that overlap OpenStreetMap buildings, streets or water were removed, along with those under 30 square metres. Each remaining footprint was simplified to a rectangle. Heights are estimated, not measured.

## People (`people.bin.gz`, `people.webp`)

- Body shapes, joints and joint weights: MakeHuman, CC0 1.0 (https://github.com/makehumancommunity/makehuman)
- Changes: posed, dressed in simulated cloth, simplified and painted with `tools/people.py` and `tools/people_pack.py`. The faces are generated and show no real person.

## Leaves and bark (`leaves.webp`)

- Leaf sprigs and bark: EZ-Tree by Daniel Greenheck, MIT License (https://github.com/dgreenheck/ez-tree)
- Changes: sprigs combined into leaf clusters. The long leaves and the palm frond were drawn for this project (`tools/leaves.py`).

## Facade panels (`panels.webp`)

- Made for this project in Blender (`tools/facade.py`). They are typical fronts, not pictures of particular buildings.
