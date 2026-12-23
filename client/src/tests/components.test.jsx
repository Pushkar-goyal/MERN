// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { Filters, Form, Pagination, State } from "../components";

afterEach(cleanup);
it("exposes a retry action on failed requests", () => {
  const reload = vi.fn();
  render(
    <State query={{ error: "Network unavailable", reload }}>
      {() => null}
    </State>,
  );
  expect(screen.getByRole("alert").textContent).toContain(
    "Network unavailable",
  );
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(reload).toHaveBeenCalledOnce();
});
it("passes controlled search and category changes to the caller", () => {
  const search = vi.fn();
  const category = vi.fn();
  render(
    <Filters
      search=""
      setSearch={search}
      options={["Coding"]}
      value=""
      setValue={category}
    />,
  );
  fireEvent.change(screen.getByRole("textbox", { name: "Search" }), {
    target: { value: "robot" },
  });
  fireEvent.change(screen.getByRole("combobox", { name: "All categories" }), {
    target: { value: "Coding" },
  });
  expect(search).toHaveBeenCalledWith("robot");
  expect(category).toHaveBeenCalledWith("Coding");
});
it("validates form fields and submits a numeric capacity", async () => {
  const submit = vi.fn();
  render(
    <Form
      fields={[{ name: "title" }, { name: "capacity", type: "number" }]}
      submit={submit}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  expect(await screen.findByText("Title is required.")).toBeTruthy();
  fireEvent.change(screen.getByRole("textbox", { name: "Title" }), {
    target: { value: "Workshop" },
  });
  fireEvent.change(screen.getByRole("spinbutton", { name: "Capacity" }), {
    target: { value: "3" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  await waitFor(() =>
    expect(submit).toHaveBeenCalledWith({ title: "Workshop", capacity: 3 }),
  );
});
it("prevents pagination before the first page and can move forward", () => {
  const setNumber = vi.fn();
  render(
    <Pagination
      data={{ total: 25, limit: 10 }}
      number={1}
      setNumber={setNumber}
    />,
  );
  expect(screen.getByRole("button", { name: "Previous page" }).disabled).toBe(
    true,
  );
  fireEvent.click(screen.getByRole("button", { name: "Next page" }));
  expect(setNumber).toHaveBeenCalledWith(2);
});
