import { GraphqlConversationPage } from "@/components/consultant/messages/GraphqlInbox";

type Props = Readonly<{
  params: Promise<{ conversation_id: string }>;
}>;

export default async function ConsultantMessageThreadPage({ params }: Props) {
  const { conversation_id } = await params;

  return (
    <div className="-mx-4 -my-5 h-[calc(100dvh-4rem)] sm:-mx-6 md:-mx-8 md:-my-8">
      <GraphqlConversationPage conversationId={conversation_id} />
    </div>
  );
}
