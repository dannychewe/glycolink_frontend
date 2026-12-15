import { GraphqlInbox } from "@/components/consultant/messages/GraphqlInbox";

export default function ConsultantMessagesPage() {
  return (
    <div className="-mx-4 -my-5 h-[calc(100dvh-4rem)] sm:-mx-6 md:-mx-8 md:-my-8">
      <GraphqlInbox />
    </div>
  );
}
