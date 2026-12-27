"use client";

import type { useTranslations } from "next-intl";
import type { CharacterPower, CharacterSkill } from "@/lib/character-creation";

type CharacterSelection = { category: "power"; name: string; rank: number };

type CharacterSkillsPowersStepProps = {
  skills: CharacterSkill[];
  powers: CharacterSelection[];
  grantedSkillNames: string[];
  choiceGroups: Array<{
    slug: string;
    selectionCount: number;
    skills: string[];
  }>;
  freeSkillNames: string[];
  selectedSkillNames: Set<string>;
  selectedFreeCount: number;
  freeSkillCount: number;
  requiredSkillCount: number;
  trainingUpgradeCount: number;
  trainingUpgradeLimit: number;
  availablePowers: CharacterPower[];
  powerSelectionLimit: number;
  skillNames: Record<string, string>;
  nex: number;
  onToggleSkill: (name: string, isRequired: boolean) => void;
  onUpdateSkillDegree: (name: string, degree: CharacterSkill["degree"]) => void;
  onTogglePower: (power: CharacterPower) => void;
  onUpdatePowerRank: (name: string, rank: number) => void;
  t: ReturnType<typeof useTranslations>;
};

export function CharacterSkillsPowersStep({
  skills,
  powers,
  grantedSkillNames,
  choiceGroups,
  freeSkillNames,
  selectedSkillNames,
  selectedFreeCount,
  freeSkillCount,
  requiredSkillCount,
  trainingUpgradeCount,
  trainingUpgradeLimit,
  availablePowers,
  powerSelectionLimit,
  skillNames,
  nex,
  onToggleSkill,
  onUpdateSkillDegree,
  onTogglePower,
  onUpdatePowerRank,
  t,
}: CharacterSkillsPowersStepProps) {
  const degreeFor = (name: string) =>
    skills.find((skill) => skill.name === name)?.degree ?? "trained";

  return (
    <div className="grid gap-6 border-t border-rule pt-6 text-sm text-paper">
      <section className="grid gap-3">
        <div>
          <h2 className="font-semibold text-paper">{t("skills")}</h2>
          <p className="text-muted">
            {t("skillsHelp", {
              selected: skills.length,
              required: requiredSkillCount,
            })}
          </p>
        </div>
        {grantedSkillNames.length > 0 && (
          <div className="grid gap-2">
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-muted">
              {t("grantedSkills")}
            </p>
            {grantedSkillNames.map((name) => (
              <SkillRow
                key={name}
                label={skillNames[name] ?? name}
                checked
                degree={degreeFor(name)}
                disabled
                nex={nex}
                onToggle={() => onToggleSkill(name, true)}
                onDegreeChange={(degree) => onUpdateSkillDegree(name, degree)}
                t={t}
              />
            ))}
          </div>
        )}
        {choiceGroups.map((group) => {
          const count = group.skills.filter(
            (name) =>
              selectedSkillNames.has(name) && !grantedSkillNames.includes(name),
          ).length;
          return (
            <div key={group.slug} className="grid gap-2">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-muted">
                {t("skillChoiceGroup", {
                  group: group.slug,
                  selected: count,
                  required: group.selectionCount,
                })}
              </p>
              {group.skills.map((name) => (
                <SkillRow
                  key={name}
                  label={skillNames[name] ?? name}
                  checked={selectedSkillNames.has(name)}
                  degree={degreeFor(name)}
                  disabled={
                    !selectedSkillNames.has(name) &&
                    count >= group.selectionCount
                  }
                  nex={nex}
                  onToggle={() => onToggleSkill(name, false)}
                  onDegreeChange={(degree) => onUpdateSkillDegree(name, degree)}
                  t={t}
                />
              ))}
            </div>
          );
        })}
        {freeSkillNames.length > 0 && (
          <div className="grid gap-2">
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-muted">
              {t("freeSkills", {
                selected: selectedFreeCount,
                required: freeSkillCount,
              })}
            </p>
            {freeSkillNames.map((name) => (
              <SkillRow
                key={name}
                label={skillNames[name] ?? name}
                checked={selectedSkillNames.has(name)}
                degree={degreeFor(name)}
                disabled={
                  !selectedSkillNames.has(name) &&
                  selectedFreeCount >= freeSkillCount
                }
                nex={nex}
                onToggle={() => onToggleSkill(name, false)}
                onDegreeChange={(degree) => onUpdateSkillDegree(name, degree)}
                t={t}
              />
            ))}
          </div>
        )}
        <p
          className={
            trainingUpgradeCount > trainingUpgradeLimit
              ? "text-blood"
              : "text-muted"
          }
        >
          {t("trainingUpgrades", {
            used: trainingUpgradeCount,
            limit: trainingUpgradeLimit,
          })}
        </p>
      </section>
      <section className="grid gap-3">
        <div>
          <h2 className="font-semibold text-paper">{t("powers")}</h2>
          <p className="text-muted">
            {t("powersHelp", {
              selected: powers.length,
              limit: powerSelectionLimit,
            })}
          </p>
        </div>
        {powerSelectionLimit === 0 ? (
          <p className="text-muted">{t("noPowerSlots")}</p>
        ) : availablePowers.length === 0 ? (
          <p className="text-muted">{t("noPowers")}</p>
        ) : (
          availablePowers.map((power) => {
            const selection = powers.find((item) => item.name === power.slug);
            const isDisabled =
              !selection && powers.length >= powerSelectionLimit;
            return (
              <label
                key={power.slug}
                className="flex flex-wrap items-center gap-3 rounded-sm border border-rule bg-ink/50 p-3"
              >
                <input
                  type="checkbox"
                  checked={Boolean(selection)}
                  disabled={isDisabled}
                  onChange={() => onTogglePower(power)}
                />
                <span className="flex-1">{power.name}</span>
                {selection && power.maxRank > 1 && (
                  <select
                    aria-label={t("powerRank", { power: power.name })}
                    value={selection.rank}
                    onChange={(event) =>
                      onUpdatePowerRank(power.slug, Number(event.target.value))
                    }
                    className="rounded-sm border border-rule bg-dossier p-1 text-xs text-paper"
                  >
                    {Array.from(
                      { length: power.maxRank },
                      (_, index) => index + 1,
                    ).map((rank) => (
                      <option key={rank} value={rank}>
                        {t("rank", { rank })}
                      </option>
                    ))}
                  </select>
                )}
              </label>
            );
          })
        )}
      </section>
    </div>
  );
}

function SkillRow({
  label,
  checked,
  degree,
  disabled,
  nex,
  onToggle,
  onDegreeChange,
  t,
}: {
  label: string;
  checked: boolean;
  degree: CharacterSkill["degree"];
  disabled: boolean;
  nex: number;
  onToggle: () => void;
  onDegreeChange: (degree: CharacterSkill["degree"]) => void;
  t: ReturnType<typeof useTranslations>;
}) {
  return (
    <label className="flex flex-wrap items-center gap-3 rounded-sm border border-rule bg-ink/50 p-3 text-paper">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={onToggle}
      />
      <span className="flex-1">{label}</span>
      {checked && (
        <select
          aria-label={t("skillDegree", { skill: label })}
          value={degree}
          onChange={(event) =>
            onDegreeChange(event.target.value as CharacterSkill["degree"])
          }
          className="rounded-sm border border-rule bg-dossier p-1 text-xs text-paper"
        >
          <option value="trained">{t("degree.trained")}</option>
          <option value="veteran" disabled={nex < 35}>
            {t("degree.veteran")}
          </option>
          <option value="expert" disabled={nex < 70}>
            {t("degree.expert")}
          </option>
        </select>
      )}
    </label>
  );
}
