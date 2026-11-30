import { getDefaultSettings } from "../../common/Settings";
import { LegacySynchronousLocalStore } from "../Utility/LegacySynchronousLocalStore";
import { Command } from "./Command";

const MakeCommand = () => ({
  id: "some-command-id",
  description: "Some Command",
  actionBinding: jest.fn(),
  fontAwesomeIcon: "square"
});

describe("Command", () => {
  test("Should look up default keybinding by id", () => {
    const command = new Command({
      ...MakeCommand(),
      id: "start-encounter"
    });
    expect(command.KeyBinding).toEqual("alt+r");
  });

  test("Should load saved command settings", () => {
    const settings = getDefaultSettings();
    settings.Commands = [
      {
        Name: "some-command-id",
        KeyBinding: "saved-keybinding",
        ShowOnActionBar: false,
        ShowInCombatantRow: false
      }
    ];
    LegacySynchronousLocalStore.Save(
      LegacySynchronousLocalStore.User,
      "Settings",
      settings
    );

    const command = new Command(MakeCommand());
    expect(command.KeyBinding).toEqual("saved-keybinding");
    expect(command.ShowOnActionBar()).toBe(false);
  });
});
