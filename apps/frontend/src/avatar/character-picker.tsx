import { Text } from '@astryxdesign/core/Text';
import { characterName, CHARACTERS } from '@open-lang/shared';
import { useId } from 'react';
import { portraitOf } from './look';
import type { Tutor } from './use-tutor';
import './character-picker.css';

/** Who teaches, large, over the faces of everyone the Member can choose. */
export function CharacterPicker({
  character: chosen,
  choose,
  hasSaveFailed,
}: Tutor) {
  const name = useId();
  return (
    <fieldset className="character-picker">
      <legend className="character-legend">Chọn người dạy bạn</legend>
      <img
        // A new element for each character, so its entrance plays again.
        key={chosen}
        className="character-portrait"
        src={portraitOf(chosen)}
        alt={`Gia sư ${characterName(chosen)}`}
      />
      <div className="character-faces">
        {CHARACTERS.map(({ id, name: label }) => (
          <label key={id} className="character-face">
            <input
              type="radio"
              name={name}
              value={id}
              checked={id === chosen}
              onChange={() => {
                choose(id);
              }}
            />
            <img src={portraitOf(id)} alt="" />
            <span>{label}</span>
          </label>
        ))}
      </div>
      {hasSaveFailed && (
        <Text as="p" role="alert" justify="center">
          Chưa lưu được lựa chọn này. Bạn vẫn học được, nhưng lần sau có thể
          phải chọn lại.
        </Text>
      )}
    </fieldset>
  );
}
