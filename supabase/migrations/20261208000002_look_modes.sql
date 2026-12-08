-- Look modes (natural / punchy / hybrid) chosen in the concept picker.
-- Stored so a re-render reproduces the same grade and so preferences can be learned later.

alter table style_choices
  add column look text not null default 'natural' check (look in ('natural', 'punchy', 'hybrid')),
  add column look_emphasis text check (look_emphasis in ('color', 'contrast', 'light', 'background')),
  add constraint style_choices_emphasis_only_hybrid check ((look = 'hybrid') = (look_emphasis is not null));
