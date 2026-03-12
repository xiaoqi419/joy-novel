style:
  target: novel
  voice: cinematic
  tone: tense
  pov: third_limited
  dialogue: natural
rules:
  do_not_change:
    - plot_facts
    - causality
    - foreshadowing
    - worldbuilding
    - character_stance
  do_not_add:
    - new_events
    - new_characters
    - new_settings
  enforce:
    - show_dont_tell
    - actionized_narration
    - no_summary_ending
    - no_explainer_voice
    - dialogue_as_real_speech
  avoid:
    - slogan_like_lines
    - analyst_tone
    - formulaic_ai_phrases
    - excessive_metaphors
output:
  length_target: keep
  paragraphing: preserve_or_improve
