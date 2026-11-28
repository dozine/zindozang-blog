import { fn } from "storybook/test";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import TagList from "@/components/tagList/TagList";
import { SessionProvider } from "next-auth/react";
import { mockTagswithCounts } from "./mock/tagData";

const meta: Meta<typeof TagList> = {
  title: "Components/TagList/TagList",
  component: TagList,
  tags: ["autodocs"],
  argTypes: {
    tags: {
      control: "object",
      description: "표시할 태그 목록 (id, name, _count.posts 포함)",
    },
    selectedTags: {
      control: "object",
      description: "현재 선택된 태그 이름 목록",
      defaultValue: [],
    },
    onTagClick: {
      action: "tagClicked",
      description: "태그 클릭 시 호출되는 함수",
    },
  },
  parameters: {
    backgrounds: {
      default: "light",
      values: [{ name: "light", value: "#f0f0f0" }],
    },
  },
};

export default meta;
type Story = StoryObj<typeof TagList>;

export const Default: Story = {
  args: {
    tags: mockTagswithCounts,
    selectedTags: [],
    onTagClick: fn(),
  },
  decorators: [
    (Story) => (
      <SessionProvider session={null}>
        <Story />
      </SessionProvider>
    ),
  ],
};

export const WithSelectedTags: Story = {
  args: {
    ...Default.args,
    selectedTags: ["React", "CSS"],
  },
  decorators: [
    (Story) => (
      <SessionProvider session={null}>
        <Story />
      </SessionProvider>
    ),
  ],
};

export const AuthenticatedUser: Story = {
  args: {
    ...Default.args,
  },
  decorators: [
    (Story) => (
      <SessionProvider session={{ user: { name: "Test User" }, expires: "2025-12-31" }}>
        <div style={{ padding: "20px" }}>
          <Story />
        </div>
      </SessionProvider>
    ),
  ],
  parameters: {
    docs: {
      description: {
        story:
          "로그인 상태에서도 태그 목록과 필터만 표시합니다. 태그 관리는 관리자 페이지에서 진행합니다.",
      },
    },
  },
};

export const EmptyList: Story = {
  args: {
    ...Default.args,
    tags: [],
  },
  decorators: [
    (Story) => (
      <SessionProvider session={null}>
        <Story />
      </SessionProvider>
    ),
  ],
};
