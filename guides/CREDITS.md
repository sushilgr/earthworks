# Asset credits and data sources

## Surfaces

The paving, building and worksite materials include sixteen [Poly Haven](https://polyhaven.com/license) scans under CC0 1.0. [Surface credits](../docs/MATERIALS.txt) lists their authors and source pages. The runtime uses packed maps, prefiltered mip levels and procedural wear.

## Sensor profile

The elevation samples and radial scatter estimate in [the virtual roof profile](../docs/lidar18-profile.js) adapt statistics from [GOOSE-Ex](https://goose-dataset.de/docs/setup/) by Raphael Hagmanns, Peter Mortimer, Miguel Granero, Thorsten Luettel and Janko Petereit. The source and this adapted profile are available under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

The profile uses Spot 03, sequence 05. Processing projected point coordinates into a virtual truck viewpoint, selected 16 elevation channels by weighted quantiles and estimated scatter from local ground-plane residuals. These are approximations for a virtual sensor. The distribution contains simulated replay data and the profile, with no raw GOOSE-Ex captures.

## Vehicle reference

The simulated braking response draws on published heavy-vehicle measurements in [FMCSA-PSV-16-009, Tables 14 and 15](https://rosap.ntl.bts.gov/view/dot/32424/dot_32424_DS1.pdf#page=24). Tractor-trailer tests do not establish operating limits for a real tipper.

## Wall impact reference

The local surface timing model adapts the loading portion of a 116 kg striker displacement record. © 2025 RISE Research Institutes of Sweden, Michele Godio and Mathias Flansbjer, [experimental data](https://zenodo.org/records/16983130) and [paper](https://doi.org/10.1016/j.ijimpeng.2025.105461). The W16 trace was aligned to contact, normalized by peak time and displacement and fitted with a two-term curve. The data and adapted timing curve are available under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) per the data archive. The game includes fitted constants. No raw lab recordings are distributed.

## Runtime components

The WebAssembly modules include C and C++ runtime components from the WASI SDK. See the [bundled notices](../docs/physics.NOTICES.txt) for the upstream terms.

Third-party terms apply to the corresponding components. No general open-source license is granted for the original Earthworks code, models, artwork or films in this release.
