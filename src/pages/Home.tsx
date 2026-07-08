import Boy from "@/components/Home/Boy";
import { FaGithub } from "react-icons/fa";
import { NavLink } from "react-router";


export default function Home() {
    return (
        <div className="relative flex flex-row h-screen w-screen p-10">
            <div className="flex flex-row justify-between w-full">
                <h3 className="gochi-hand-regular text-2xl text-primary">ExcileBoard</h3>
                <div className="flex flex-row justify-between gap-2">
                    <FaGithub className="text-2xl text-primary cursor-pointer hover:scale-125 transition-all duration-200"/>
                </div>
            </div>
            <div className="absolute w-50 h-50 bottom-72 left-10 animate-breathe">
                <h3 className="gochi-hand-regular w-64 h-32 border-black border-4 rounded-md flex justify-center items-center text-center px-6">
                "Where is my canvas?"
            </h3>
                <Boy/>
            </div>

            <div className="flex flex-col absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
                <h1 className="text-6xl underline underline-offset-8 gochi-hand-regular">ExcileBoard</h1>
                <span className="gochi-hand-regular text-2xl text-primary">where messy ideas live</span>
                <button className="text-3xl gochi-hand-regular hover:scale-125 transition-all duration-200 mt-10 rounded-md border-4 border-black border-dotted hover:cursor-pointer">
                    <NavLink to={"/board"}>Start</NavLink>
                </button>
            </div>

            <div className="absolute right-10 bottom-10 flex flex-col">
                <span className="gochi-hand-regular font-thin text-md">V 0.1.0</span>
                <span className="gochi-hand-regular font-thin text-md">handcrafted in small room</span>
                <span className="gochi-hand-regular font-thin text-md line-through">copyright</span>
            </div>

        </div>
    )
}